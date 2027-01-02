package com.smartcafe.smartcafe.service;

import com.smartcafe.smartcafe.model.AppUsers;

import java.util.Optional;

public interface JwtService {
    // The token only says who the user is. Role and cafe are read from the database on every request.
    // supportCafeId is null, except in the token the platform owner gets to enter one cafe.
    record StaffToken(Integer userId,int version,Integer supportCafeId){}
    String generateToken(AppUsers user);
    String generateSupportToken(AppUsers user,Integer cafeId);
    Optional<StaffToken> readToken(String token);
}
