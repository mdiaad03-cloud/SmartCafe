package com.smartcafe.smartcafe.service;
import com.smartcafe.smartcafe.dto.AuthView;
import com.smartcafe.smartcafe.dto.ChangePasswordPayload;
import com.smartcafe.smartcafe.dto.LoginPayload;
import com.smartcafe.smartcafe.dto.ProfilePayload;
import com.smartcafe.smartcafe.dto.SignupPayload;
public interface AuthService {
    // clientAddress is the key of the caller in the rate limits.
    AuthView login(LoginPayload payload,String clientAddress);
    AuthView me();
    AuthView updateProfile(ProfilePayload payload);
    AuthView changePassword(ChangePasswordPayload payload,String clientAddress);
    AuthView signup(SignupPayload payload);
}
