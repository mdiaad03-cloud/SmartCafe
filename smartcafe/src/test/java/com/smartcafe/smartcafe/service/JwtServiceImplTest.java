package com.smartcafe.smartcafe.service;
import static org.junit.jupiter.api.Assertions.*;
import java.lang.management.ManagementFactory;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;
import javax.crypto.SecretKey;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import com.smartcafe.smartcafe.model.AppUsers;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtBuilder;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.CompressionAlgorithm;
import io.jsonwebtoken.security.Keys;
public class JwtServiceImplTest {
    private static final String SECRET="unit-test-secret-that-is-long-enough-1234";
    private static final String BIG="A".repeat(8_000_000);
    private static final String SMALL="A".repeat(200);
    // Each parse must stay far below the unpacked payload.
    private static final long MAX_ALLOCATED=2_000_000;
    private final SecretKey ourKey=Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
    private final SecretKey otherKey=Keys.hmacShaKeyFor("another-secret-that-is-long-enough-123456".getBytes(StandardCharsets.UTF_8));
    private final JwtServiceImpl service=new JwtServiceImpl(SECRET, 60000);
    private AppUsers user(){
        AppUsers user=new AppUsers();
        user.setId(7);
        user.setTokenVersion(3);
        return user;
    }
    private JwtBuilder claims(String filler){
        return Jwts.builder().subject("7").claim("ver", 3).claim("x", filler).expiration(new Date(System.currentTimeMillis()+60000));
    }
    private CompressionAlgorithm zip(String id){
        return "DEF".equals(id)?Jwts.ZIP.DEF:Jwts.ZIP.GZIP;
    }
    private long allocated(){
        return ((com.sun.management.ThreadMXBean)ManagementFactory.getThreadMXBean()).getThreadAllocatedBytes(Thread.currentThread().getId());
    }
    // Once small enough to pass the length limit, once as a bomb that unpacks to 8 MB.
    private void assertRejectedCheaply(String zip,Function<JwtBuilder,String> finish){
        String small=finish.apply(claims(SMALL).compressWith(zip(zip)));
        assertTrue(small.length()<=1000, "must pass the length limit: "+small.length());
        assertEquals(Optional.empty(), service.readToken(small));
        String bomb=finish.apply(claims(BIG).compressWith(zip(zip)));
        assertTrue(bomb.length()<BIG.length()/100);
        long before=allocated();
        assertEquals(Optional.empty(), service.readToken(bomb));
        long used=allocated()-before;
        assertTrue(used<MAX_ALLOCATED, "allocated "+used);
    }
    @Test
    void validToken_isRead_andFitsTheLimit(){
        String token=service.generateToken(user());
        assertTrue(token.length()<300, "length "+token.length());
        assertEquals(Optional.of(new JwtService.StaffToken(7, 3, null)), service.readToken(token));
    }
    @Test
    void supportToken_namesTheCafe_andLastsOneHour(){
        String token=service.generateSupportToken(user(), 42);
        assertEquals(Optional.of(new JwtService.StaffToken(7, 3, 42)), service.readToken(token));
        Claims claims=Jwts.parser().verifyWith(ourKey).build().parseSignedClaims(token).getPayload();
        assertEquals(3600000, claims.getExpiration().getTime()-claims.getIssuedAt().getTime());
    }
    @Test
    void wrongSupportCafe_isRejected(){
        assertEquals(42, service.readToken(claims(SMALL).claim("cafe", 42).signWith(ourKey).compact()).orElseThrow().supportCafeId());
        for(Object cafe:new Object[]{"42", "", true, 1.5, 3000000000L, List.of(42)}){
            assertEquals(Optional.empty(), service.readToken(claims(SMALL).claim("cafe", cafe).signWith(ourKey).compact()), cafe.toString());
        }
    }
    @Test
    void expiredToken_isRejected(){
        assertEquals(Optional.empty(), service.readToken(new JwtServiceImpl(SECRET, -1000).generateToken(user())));
    }
    @Test
    void wrongSignature_isRejected(){
        assertEquals(Optional.empty(), service.readToken(claims(SMALL).signWith(otherKey).compact()));
    }
    @Test
    void malformedTokens_areRejected(){
        for(String token:new String[]{null, "", "abc", "a.b", "..", "a.b.c", "a.b.c.d", "a.b.c.d.e"}){
            assertEquals(Optional.empty(), service.readToken(token), token);
        }
    }
    @Test
    void tooLongToken_isRejected_evenWithOurSignature(){
        assertTrue(service.readToken(claims(SMALL).signWith(ourKey).compact()).isPresent());
        assertEquals(Optional.empty(), service.readToken(claims("A".repeat(1000)).signWith(ourKey).compact()));
    }
    @ParameterizedTest
    @ValueSource(strings={"DEF", "GZIP"})
    void compressedJwe_withDirectKey_isRejected(String zip){
        SecretKey key=Jwts.ENC.A128CBC_HS256.key().build();
        assertRejectedCheaply(zip, jwt->jwt.encryptWith(key, Jwts.ENC.A128CBC_HS256).compact());
    }
    @ParameterizedTest
    @ValueSource(strings={"DEF", "GZIP"})
    void compressedJwe_withRsaOaep_isRejected(String zip){
        var keys=Jwts.SIG.RS256.keyPair().build();
        assertRejectedCheaply(zip, jwt->jwt.encryptWith(keys.getPublic(), Jwts.KEY.RSA_OAEP, Jwts.ENC.A256GCM).compact());
    }
    @ParameterizedTest
    @ValueSource(strings={"DEF", "GZIP"})
    void compressedUnsecuredToken_isRejected(String zip){
        assertRejectedCheaply(zip, JwtBuilder::compact);
    }
    @ParameterizedTest
    @ValueSource(strings={"DEF", "GZIP"})
    void compressedToken_withWrongSignature_isRejected(String zip){
        assertRejectedCheaply(zip, jwt->jwt.signWith(otherKey).compact());
    }
    // Fails if the parser ever gets its compression algorithms back: everything else in this token is valid.
    @ParameterizedTest
    @ValueSource(strings={"DEF", "GZIP"})
    void compressedToken_isRejected_evenWithOurSignature(String zip){
        assertRejectedCheaply(zip, jwt->jwt.signWith(ourKey).compact());
    }
}
