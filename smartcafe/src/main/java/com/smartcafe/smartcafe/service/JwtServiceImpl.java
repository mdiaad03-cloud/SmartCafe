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
import java.util.Optional;

@Service
public class JwtServiceImpl implements JwtService{
    private static final String VERSION="ver";
    // Our own tokens are about 200 characters.
    private static final int MAX_TOKEN_LENGTH=1000;
    private final SecretKey signingKey;
    private final long jwtExpirationMs;
    public JwtServiceImpl(@Value("${app.jwt.secret:}") String jwtSecret,@Value("${app.jwt.expiration-ms:86400000}") long jwtExpirationMs){
        byte[] secret=jwtSecret.getBytes(StandardCharsets.UTF_8);
        if(jwtSecret.isBlank()||secret.length<32){
            throw new IllegalStateException("app.jwt.secret (APP_JWT_SECRET) must be set and at least 32 bytes long");
        }
        this.signingKey=Keys.hmacShaKeyFor(secret);
        this.jwtExpirationMs=jwtExpirationMs;
    }
    @Override
    public String generateToken(AppUsers users){
        return Jwts.builder()
                .subject(String.valueOf(users.getId()))
                .claim(VERSION,users.currentTokenVersion())
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis()+jwtExpirationMs))
                .signWith(signingKey)
                .compact();
    }
    @Override
    public Optional<StaffToken> readToken(String token){
        // Only a signed token has three parts. An encrypted one (JWE) has five and never reaches the parser.
        if(token==null||token.length()>MAX_TOKEN_LENGTH||token.chars().filter(c->c=='.').count()!=2){
            return Optional.empty();
        }
        try{
            // No compression algorithm is allowed, so a "zip" header can never unpack a payload (CVE-2026-142242).
            Claims claims=Jwts.parser().verifyWith(signingKey).zip().clear().and().build().parseSignedClaims(token).getPayload();
            Integer version=claims.get(VERSION,Integer.class);
            if(version==null||claims.getExpiration()==null){
                return Optional.empty();
            }
            return Optional.of(new StaffToken(Integer.valueOf(claims.getSubject()),version));
        }catch(JwtException|IllegalArgumentException e){
            return Optional.empty();
        }
    }
}
