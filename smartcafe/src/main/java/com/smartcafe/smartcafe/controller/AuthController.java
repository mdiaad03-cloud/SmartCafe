package com.smartcafe.smartcafe.controller;

import com.smartcafe.smartcafe.config.ClientAddress;
import com.smartcafe.smartcafe.config.RateLimit;
import com.smartcafe.smartcafe.config.RateLimited;
import com.smartcafe.smartcafe.dto.AuthView;
import com.smartcafe.smartcafe.dto.ChangePasswordPayload;
import com.smartcafe.smartcafe.dto.LoginPayload;
import com.smartcafe.smartcafe.dto.ProfilePayload;
import com.smartcafe.smartcafe.dto.SignupPayload;
import com.smartcafe.smartcafe.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.AllArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@AllArgsConstructor
@RequestMapping("/api")
public class AuthController {
    private final AuthService authService;
    private final ClientAddress clientAddress;
    @RateLimited(RateLimit.LOGIN)
    @PostMapping("/auth/login")
    public AuthView login(@RequestBody LoginPayload payload,HttpServletRequest request){
        return authService.login(payload,clientAddress.of(request));
    }
    @GetMapping("/auth/me")
    public AuthView me(){
        return authService.me();
    }
    @PutMapping("/auth/profile")
    public AuthView updateProfile(@RequestBody ProfilePayload payload){
        return authService.updateProfile(payload);
    }
    @PostMapping("/auth/change-password")
    public AuthView changePassword(@RequestBody ChangePasswordPayload payload,HttpServletRequest request){
        return authService.changePassword(payload,clientAddress.of(request));
    }
    @RateLimited(RateLimit.SIGNUP)
    @PostMapping("/signup")
    public AuthView signup(@RequestBody SignupPayload payload){
        return authService.signup(payload);
    }
}
