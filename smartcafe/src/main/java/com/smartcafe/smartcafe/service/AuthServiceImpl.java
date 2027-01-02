package com.smartcafe.smartcafe.service;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.config.RateLimit;
import com.smartcafe.smartcafe.config.RateLimiter;
import com.smartcafe.smartcafe.dto.AuthView;
import com.smartcafe.smartcafe.dto.ChangePasswordPayload;
import com.smartcafe.smartcafe.dto.LoginPayload;
import com.smartcafe.smartcafe.dto.ProfilePayload;
import com.smartcafe.smartcafe.dto.SignupPayload;
import com.smartcafe.smartcafe.dto.StaffUser;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.repository.CafeRepository;
@Service
public class AuthServiceImpl implements AuthService {
    private final AppUsersRepository appUsersRepository;
    private final CafeRepository cafeRepository;
    private final CafeService cafeService;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;
    private final RateLimiter rateLimiter;
    private final CafeCreator cafeCreator;
    private final String dummyHash;
    public AuthServiceImpl(AppUsersRepository appUsersRepository,CafeRepository cafeRepository,CafeService cafeService,JwtService jwtService,PasswordEncoder passwordEncoder,RateLimiter rateLimiter,CafeCreator cafeCreator){
        this.appUsersRepository=appUsersRepository;
        this.cafeRepository=cafeRepository;
        this.cafeService=cafeService;
        this.jwtService=jwtService;
        this.passwordEncoder=passwordEncoder;
        this.rateLimiter=rateLimiter;
        this.cafeCreator=cafeCreator;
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
        StaffUser staff=CurrentStaff.get();
        return new AuthView(null, staff.email(), staff.name()!=null?staff.name():"", staff.role(), cafeService.toStatus(cafeService.getCurrentCafe()));
    }
    @Override
    @Transactional
    public AuthView updateProfile(ProfilePayload payload){
        AppUsers user=lockOwnAccount();
        user.setName(Texts.required(payload.name(), 80, "name"));
        return toView(appUsersRepository.save(user), getCafe(user), null);
    }
    @Override
    @Transactional
    public AuthView changePassword(ChangePasswordPayload payload,String clientAddress){
        AppUsers user=lockOwnAccount();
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
        CafeCreator.NewCafe created=cafeCreator.create(payload.cafeName(), payload.ownerName(), payload.phone(), payload.email(), payload.password(), Plans.PRO);
        return toView(created.owner(), created.cafe(), jwtService.generateToken(created.owner()));
    }
    // In support mode the signed-in cafe is not the cafe of the account. A support token must not change the platform owner's account or get a full token from it.
    private AppUsers lockOwnAccount(){
        StaffUser staff=CurrentStaff.get();
        AppUsers user=appUsersRepository.findLockedById(staff.id()).orElseThrow(()->BusinessException.notFound("user not found"));
        if(!staff.cafeId().equals(user.getCafeId())){
            throw BusinessException.forbidden("not available in support mode");
        }
        return user;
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
