package com.smartcafe.smartcafe.service;

import com.smartcafe.smartcafe.model.AppUsers;

public interface JwtService {
    String generateToken(AppUsers user);
    String extractEmail(String token);
    String extractRole(String token);
    boolean isTokenValied(String token);
}
