package com.smartcafe.smartcafe.controller;

import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.service.JwtService;
import lombok.AllArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@AllArgsConstructor
@RequestMapping("/api/auth")
public class AuthController {
    private AppUsersRepository AppUsersrepository;
    private PasswordEncoder Passwordencoder;
    private JwtService Jwtservice;
    @PostMapping("/login")
    public Map<String,String> login(@RequestBody AppUsers user){
        AppUsers found=null;
        if(user.getEmail()!=null){
            found=AppUsersrepository.findByEmail(user.getEmail()).orElse(null);
        }
        if(found==null||found.getRole()==null||user.getPassword()==null||!Passwordencoder.matches(user.getPassword(),found.getPassword())){
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Invalid email or password");
        }
        String token=Jwtservice.generateToken(found);
        String name=found.getName()!=null?found.getName():"";
        return Map.of("token",token,"email",found.getEmail(),"name",name,"role",found.getRole().name());
    }
    @GetMapping("/me")
    public Map<String,String> me(){
        Authentication auth=SecurityContextHolder.getContext().getAuthentication();
        String role=auth.getAuthorities().iterator().next().getAuthority().replace("ROLE_","");
        return Map.of("email",auth.getName(),"role",role);
    }

}
