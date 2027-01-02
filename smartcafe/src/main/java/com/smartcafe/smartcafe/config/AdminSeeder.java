package com.smartcafe.smartcafe.config;

import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import lombok.AllArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;

@Component
@AllArgsConstructor
@Order(1)
public class AdminSeeder implements CommandLineRunner {
    private static final Logger log=LoggerFactory.getLogger(AdminSeeder.class);
    private AppUsersRepository AppUsersrepository;
    private PasswordEncoder Passwordencoder;
    private Environment Env;
    @Override
    public void run(String... args){
        String email=normalize(Env.getProperty("app.admin.email","admin@smartcafe.com"));
        String password=Env.getProperty("app.admin.password","");
        if(AppUsersrepository.existsByEmail(email)){
            return;
        }
        if(password.isBlank()){
            log.warn("app.admin.password (ADMIN_PASSWORD) is empty, the admin user was not created");
            return;
        }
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
