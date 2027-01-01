package com.smartcafe.smartcafe.service;

import com.smartcafe.smartcafe.model.AppUsers;

import java.util.Optional;

public interface JwtService {
    // The token only says who the user is. Role and cafe are read from the database on every request.
    record StaffToken(Integer userId,int version){}
    String generateToken(AppUsers user);
    Optional<StaffToken> readToken(String token);
}
