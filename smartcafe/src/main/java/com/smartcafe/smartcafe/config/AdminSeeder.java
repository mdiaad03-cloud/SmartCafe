package com.smartcafe.smartcafe.config;

import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.model.Role;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import lombok.AllArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@AllArgsConstructor
public class AdminSeeder implements CommandLineRunner {
    private AppUsersRepository AppUsersrepository;
    private PasswordEncoder Passwordencoder;
    private Environment Env;
    @Override
    public void run(String... args){
        String email=Env.getProperty("app.admin.email","admin@smartcafe.com");
        String password=Env.getProperty("app.admin.password","");
        if(AppUsersrepository.existsByEmail(email)){
            return;
        }
        if(password.isBlank()){
            System.out.println("WARNING: app.admin.password (ADMIN_PASSWORD) is empty, admin user "+email+" was not created");
            return;
        }
        AppUsers admin=new AppUsers();
        admin.setName("Admin");
        admin.setEmail(email);
        admin.setPassword(Passwordencoder.encode(password));
        admin.setRole(Role.ADMIN);
        AppUsersrepository.save(admin);
    }

}
