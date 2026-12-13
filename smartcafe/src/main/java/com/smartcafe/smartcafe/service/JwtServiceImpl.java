package com.smartcafe.smartcafe.service;

import com.smartcafe.smartcafe.model.AppUsers;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
public class JwtServiceImpl implements JwtService{
    @Value("${app.jwt.secret:smartcafe-local-dev-jwt-secret-key-min-32-chars!}")
    private String jwtSecret;
    @Value("${app.jwt.expiration-ms:86400000}")
    private Long jwtExpirationMs;
    private SecretKey getSigningKey(){
        return Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8));
    }
    @Override
    public String generateToken(AppUsers users){
        return Jwts.builder()
                .subject(users.getEmail())
                .claim("role",users.getRole().name())
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis()+jwtExpirationMs))
                .signWith(getSigningKey())
                .compact();
    }
    private Claims extractAllClaims(String token){
        return Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
    @Override
    public String extractEmail(String token){
        return extractAllClaims(token).getSubject();
    }
    @Override
    public String extractRole(String token){
        return extractAllClaims(token).get("role",String.class);
    }
    @Override
    public boolean isTokenValied(String token){
        try{
            extractAllClaims(token);
            return true;
        }catch(JwtException|IllegalArgumentException e){
            return false;
        }
    }


}
