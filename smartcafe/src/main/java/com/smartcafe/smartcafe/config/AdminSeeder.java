package com.smartcafe.smartcafe.config;

import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.service.CafeClock;
import lombok.AllArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Locale;

@Component
@AllArgsConstructor
@Order(1)
public class AdminSeeder implements CommandLineRunner {
    private static final Logger log=LoggerFactory.getLogger(AdminSeeder.class);
    private static final String OLD_OWNER="admin@smartcafe.com";
    private static final LocalDate REPLACE_UNTIL=LocalDate.of(2027,1,5);
    private AppUsersRepository AppUsersrepository;
    private PasswordEncoder Passwordencoder;
    private Environment Env;
    private PlatformTransactionManager TransactionManager;
    private CafeClock Cafeclock;
    @Override
    public void run(String... args){
        String email=normalize(Env.getProperty("app.admin.email","admin@smartcafe.com"));
        String password=Env.getProperty("app.admin.password","");
        // One-time replacement of every login account, confirmed by the owner on 2027-01-02. Remove this block after it has run.
        if(shouldReplaceAccounts(email)){
            if(email.isBlank()||!isAcceptable(password)){
                log.warn("The login accounts were not replaced: app.admin.email (ADMIN_EMAIL) must be set and app.admin.password (ADMIN_PASSWORD) must be 8 to 72 characters");
                return;
            }
            replaceAccounts(email,password);
            return;
        }
        if(AppUsersrepository.existsByEmail(email)){
            return;
        }
        if(password.isBlank()){
            log.warn("app.admin.password (ADMIN_PASSWORD) is empty, the admin user was not created");
            return;
        }
        createOwner(email,password);
    }
    private boolean shouldReplaceAccounts(String email){
        return !OLD_OWNER.equals(email)
            &&!Cafeclock.today().isAfter(REPLACE_UNTIL)
            &&isSuperAdmin(OLD_OWNER)
            &&!isSuperAdmin(email);
    }
    private boolean isSuperAdmin(String email){
        return AppUsersrepository.findByEmail(email).filter(user->"SUPER_ADMIN".equals(user.getAccessRole())).isPresent();
    }
    // The same limits as Texts.password: BCrypt reads 72 bytes at most.
    private static boolean isAcceptable(String password){
        return !password.isBlank()&&password.length()>=8&&password.length()<=72&&password.getBytes(StandardCharsets.UTF_8).length<=72;
    }
    // All or nothing: when the new owner can not be created, the old accounts stay.
    private void replaceAccounts(String email,String password){
        Long replaced=new TransactionTemplate(TransactionManager).execute(status->{
            long users=AppUsersrepository.count();
            AppUsersrepository.deleteAllInBatch();
            AppUsersrepository.flush();
            createOwner(email,password);
            return users;
        });
        log.info("Replaced {} login accounts with the new platform owner",replaced);
    }
    private void createOwner(String email,String password){
        AppUsers admin=new AppUsers();
        admin.setName("Admin");
        admin.setEmail(email);
        admin.setPassword(Passwordencoder.encode(password));
        admin.changeAccessRole("SUPER_ADMIN");
        admin.setCafeId(Cafe.FIRST_ID);
        admin.setActive(true);
        admin.setTokenVersion(0);
        AppUsersrepository.save(admin);
    }
    static String normalize(String email){
        return email.strip().toLowerCase(Locale.ROOT);
    }

}
