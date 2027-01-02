package com.smartcafe.smartcafe.service;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.config.RateLimit;
import com.smartcafe.smartcafe.config.RateLimiter;
import com.smartcafe.smartcafe.dto.AuthView;
import com.smartcafe.smartcafe.dto.ChangePasswordPayload;
import com.smartcafe.smartcafe.dto.LoginPayload;
import com.smartcafe.smartcafe.dto.SignupPayload;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.repository.CafeRepository;
@Service
public class AuthServiceImpl implements AuthService {
    private static final int TRIAL_DAYS=14;
    private static final int FIRST_TABLES=4;
    private static final double DEFAULT_SERVICE_RATE=0.12;
    private final AppUsersRepository appUsersRepository;
    private final CafeRepository cafeRepository;
    private final CafeService cafeService;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;
    private final RateLimiter rateLimiter;
    private final CafeClock cafeClock;
    private final JdbcTemplate jdbcTemplate;
    private final String dummyHash;
    public AuthServiceImpl(AppUsersRepository appUsersRepository,CafeRepository cafeRepository,CafeService cafeService,JwtService jwtService,PasswordEncoder passwordEncoder,RateLimiter rateLimiter,CafeClock cafeClock,JdbcTemplate jdbcTemplate){
        this.appUsersRepository=appUsersRepository;
        this.cafeRepository=cafeRepository;
        this.cafeService=cafeService;
        this.jwtService=jwtService;
        this.passwordEncoder=passwordEncoder;
        this.rateLimiter=rateLimiter;
        this.cafeClock=cafeClock;
        this.jdbcTemplate=jdbcTemplate;
        this.dummyHash=passwordEncoder.encode(UUID.randomUUID().toString());
    }
    @Override
    public AuthView login(LoginPayload payload,String clientAddress){
        if(payload==null){
            passwordEncoder.matches("", dummyHash);
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        String email=Texts.normalizeEmail(payload.email());
        String password=payload.password()!=null?payload.password():"";
        if(email.length()>254||password.getBytes(StandardCharsets.UTF_8).length>72){
            passwordEncoder.matches("", dummyHash);
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        checkGuesses(email, clientAddress);
        AppUsers user=appUsersRepository.findByEmail(email).orElse(null);
        // An unknown email costs the same time as a wrong password.
        boolean matches=passwordEncoder.matches(password, user!=null?user.getPassword():dummyHash);
        if(user==null||!matches||!user.isUsable()){
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        rateLimiter.reset(RateLimit.LOGIN_EMAIL, guessKey(email, clientAddress));
        Cafe cafe=getCafe(user);
        if(!StaffRoles.worksOnPlan(user.getAccessRole(), cafe.getPlan())){
            throw BusinessException.forbidden("upgrade your plan");
        }
        return toView(user, cafe, jwtService.generateToken(user));
    }
    @Override
    @Transactional(readOnly=true)
    public AuthView me(){
        AppUsers user=appUsersRepository.findById(CurrentStaff.get().id()).orElseThrow(()->BusinessException.notFound("user not found"));
        return toView(user, getCafe(user), null);
    }
    @Override
    @Transactional
    public AuthView changePassword(ChangePasswordPayload payload,String clientAddress){
        AppUsers user=appUsersRepository.findLockedById(CurrentStaff.get().id()).orElseThrow(()->BusinessException.notFound("user not found"));
        checkGuesses(user.getEmail(), clientAddress);
        if(payload==null||payload.currentPassword()==null||payload.currentPassword().getBytes(StandardCharsets.UTF_8).length>72||!passwordEncoder.matches(payload.currentPassword(), user.getPassword())){
            throw new BusinessException("current password is wrong");
        }
        user.setPassword(passwordEncoder.encode(Texts.password(payload.newPassword())));
        user.killTokens();
        appUsersRepository.save(user);
        rateLimiter.reset(RateLimit.LOGIN_EMAIL, guessKey(user.getEmail(), clientAddress));
        return toView(user, getCafe(user), jwtService.generateToken(user));
    }
    @Override
    @Transactional
    public AuthView signup(SignupPayload payload){
        if(payload==null||(payload.website()!=null&&!payload.website().isBlank())){
            throw new BusinessException("invalid request");
        }
        String cafeName=Texts.required(payload.cafeName(), 80, "cafe name");
        String ownerName=Texts.required(payload.ownerName(), 80, "name");
        String phone=Texts.phone(payload.phone());
        String email=Texts.email(payload.email());
        String password=Texts.password(payload.password());
        if(appUsersRepository.existsByEmail(email)){
            throw BusinessException.conflict("email already used");
        }
        Cafe cafe=new Cafe();
        cafe.setSlug(newSlug(cafeName));
        cafe.setName(cafeName);
        cafe.setNameAr(cafeName.codePoints().anyMatch(c->Character.UnicodeScript.of(c)==Character.UnicodeScript.ARABIC)?cafeName:"");
        cafe.setPhone(phone);
        cafe.setServiceRate(DEFAULT_SERVICE_RATE);
        cafe.setBookingEnabled(true);
        cafe.setPlan(Plans.PRO);
        cafe.setTrial(true);
        cafe.setStatus("ACTIVE");
        cafe.setPaidUntil(cafeClock.today().plusDays(TRIAL_DAYS));
        cafe.setCreatedAt(cafeClock.nowUtc());
        cafe=cafeRepository.saveAndFlush(cafe);
        AppUsers owner=new AppUsers();
        owner.setName(ownerName);
        owner.setEmail(email);
        owner.setPassword(passwordEncoder.encode(password));
        owner.changeAccessRole("ADMIN");
        owner.setCafeId(cafe.getId());
        owner.setActive(true);
        owner.setTokenVersion(0);
        try{
            owner=appUsersRepository.saveAndFlush(owner);
        }catch(DataIntegrityViolationException e){
            throw BusinessException.conflict("email already used");
        }
        addFirstTables(cafe.getId());
        return toView(owner, cafe, jwtService.generateToken(owner));
    }
    // This request's Hibernate session belongs to no cafe, so the new cafe's tables are written with plain SQL in the same transaction.
    private void addFirstTables(Integer cafeId){
        List<Object[]> rows=new ArrayList<>();
        for(int number=1;number<=FIRST_TABLES;number++){
            rows.add(new Object[]{cafeId, number, 4, UUID.randomUUID().toString(), "AVAILABLE"});
        }
        jdbcTemplate.batchUpdate("insert into cafe_table (cafe_id,number,seats,qr_token,status) values (?,?,?,?,?)", rows);
    }
    private String newSlug(String cafeName){
        String slug=Normalizer.normalize(cafeName, Normalizer.Form.NFKD).toLowerCase(Locale.ROOT).replaceAll("\\p{M}+", "").replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
        if(slug.length()>40){
            slug=slug.substring(0, 40).replaceAll("-+$", "");
        }
        String base=slug.isEmpty()?"cafe":slug;
        while(slug.length()<3||cafeRepository.existsBySlug(slug)){
            slug=base+"-"+UUID.randomUUID().toString().substring(0, 6);
        }
        return slug;
    }
    // The narrow limit comes first: an address that used it up takes nothing more from the shared one,
    // so a stranger's wrong guesses can not lock the owner out.
    private void checkGuesses(String email,String clientAddress){
        rateLimiter.check(RateLimit.LOGIN_EMAIL, guessKey(email, clientAddress));
        rateLimiter.check(RateLimit.LOGIN_EMAIL_TOTAL, email);
    }
    private static String guessKey(String email,String clientAddress){
        return email+" "+clientAddress;
    }
    private Cafe getCafe(AppUsers user){
        return cafeRepository.findById(user.getCafeId()).orElseThrow(()->BusinessException.notFound("cafe not found"));
    }
    private AuthView toView(AppUsers user,Cafe cafe,String token){
        return new AuthView(token, user.getEmail(), user.getName()!=null?user.getName():"", user.getAccessRole(), cafeService.toStatus(cafe));
    }
}
