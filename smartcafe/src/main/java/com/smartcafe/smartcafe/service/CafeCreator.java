package com.smartcafe.smartcafe.service;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.repository.CafeRepository;
import lombok.AllArgsConstructor;
// Makes a cafe with its owner and first tables, for sign-up and for the platform owner.
// It works in the caller's transaction, so a failure leaves nothing behind.
@Component
@AllArgsConstructor
class CafeCreator {
    private static final int TRIAL_DAYS=14;
    private static final int FIRST_TABLES=4;
    private static final double DEFAULT_SERVICE_RATE=0.12;
    private final AppUsersRepository appUsersRepository;
    private final CafeRepository cafeRepository;
    private final PasswordEncoder passwordEncoder;
    private final CafeClock cafeClock;
    private final JdbcTemplate jdbcTemplate;
    record NewCafe(Cafe cafe,AppUsers owner){}
    NewCafe create(String newCafeName,String newOwnerName,String newPhone,String newEmail,String newPassword,String plan){
        String cafeName=Texts.required(newCafeName, 80, "cafe name");
        String ownerName=Texts.required(newOwnerName, 80, "name");
        String phone=Texts.phone(newPhone);
        String email=Texts.email(newEmail);
        String password=Texts.password(newPassword);
        requireUnused(email);
        Cafe cafe=new Cafe();
        cafe.setSlug(newSlug(cafeName));
        cafe.setName(cafeName);
        cafe.setNameAr(cafeName.codePoints().anyMatch(c->Character.UnicodeScript.of(c)==Character.UnicodeScript.ARABIC)?cafeName:"");
        cafe.setPhone(phone);
        cafe.setServiceRate(DEFAULT_SERVICE_RATE);
        cafe.setBookingEnabled(true);
        cafe.setPlan(plan);
        cafe.setTrial(true);
        cafe.setStatus("ACTIVE");
        cafe.setPaidUntil(cafeClock.today().plusDays(TRIAL_DAYS));
        cafe.setCreatedAt(cafeClock.nowUtc());
        cafe=cafeRepository.saveAndFlush(cafe);
        AppUsers owner=saveOwner(cafe.getId(), ownerName, email, password);
        addFirstTables(cafe.getId());
        return new NewCafe(cafe, owner);
    }
    AppUsers addOwner(Integer cafeId,String newOwnerName,String newEmail,String newPassword){
        String ownerName=Texts.required(newOwnerName, 80, "name");
        String email=Texts.email(newEmail);
        String password=Texts.password(newPassword);
        requireUnused(email);
        return saveOwner(cafeId, ownerName, email, password);
    }
    private void requireUnused(String email){
        if(appUsersRepository.existsByEmail(email)){
            throw BusinessException.conflict("email already used");
        }
    }
    private AppUsers saveOwner(Integer cafeId,String name,String email,String password){
        AppUsers owner=new AppUsers();
        owner.setName(name);
        owner.setEmail(email);
        owner.setPassword(passwordEncoder.encode(password));
        owner.changeAccessRole("ADMIN");
        owner.setCafeId(cafeId);
        owner.setActive(true);
        owner.setTokenVersion(0);
        try{
            return appUsersRepository.saveAndFlush(owner);
        }catch(DataIntegrityViolationException e){
            throw BusinessException.conflict("email already used");
        }
    }
    // This request's Hibernate session does not belong to the new cafe, so its tables are written with plain SQL in the same transaction.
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
}
