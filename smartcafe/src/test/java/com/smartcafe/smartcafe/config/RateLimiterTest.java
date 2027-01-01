package com.smartcafe.smartcafe.config;
import static org.junit.jupiter.api.Assertions.*;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import com.smartcafe.smartcafe.exception.BusinessException;
public class RateLimiterTest {
    private Instant now=Instant.parse("2027-01-01T00:00:00Z");
    private final RateLimitProperties properties=new RateLimitProperties();
    private final RateLimiter limiter=new RateLimiter(properties, new Clock(){
        @Override
        public Instant instant(){
            return now;
        }
        @Override
        public ZoneId getZone(){
            return ZoneOffset.UTC;
        }
        @Override
        public Clock withZone(ZoneId zone){
            return this;
        }
    });
    private boolean allowed(String key){
        try{
            limiter.check(RateLimit.BOOKING, key);
            return true;
        }catch(BusinessException e){
            assertEquals(429, e.getStatus().value());
            return false;
        }
    }
    @Test
    void bucket_refillsSlowly_andNeverOverflows(){
        for(int i=0;i<10;i++){
            assertTrue(allowed("a"));
        }
        assertFalse(allowed("a"));
        now=now.plus(Duration.ofMinutes(5));
        assertFalse(allowed("a"));
        now=now.plus(Duration.ofMinutes(1));
        assertTrue(allowed("a"));
        assertFalse(allowed("a"));
        now=now.plus(Duration.ofDays(1));
        for(int i=0;i<10;i++){
            assertTrue(allowed("a"));
        }
        assertFalse(allowed("a"));
    }
    @Test
    void memory_isBounded_andOldKeysGo(){
        for(int i=0;i<RateLimiter.MAX_KEYS+500;i++){
            assertTrue(allowed("key"+i));
        }
        assertEquals(RateLimiter.MAX_KEYS, limiter.size(RateLimit.BOOKING));
        now=now.plus(Duration.ofHours(2));
        assertTrue(allowed("new"));
        assertEquals(1, limiter.size(RateLimit.BOOKING));
    }
    @Test
    void limits_canBeSwitchedOff(){
        properties.setEnabled(false);
        for(int i=0;i<1000;i++){
            assertTrue(allowed("a"));
        }
    }
    @Test
    void clientAddress_trustsCloudflareOnlyWhenTold(){
        MockHttpServletRequest request=new MockHttpServletRequest();
        request.setRemoteAddr("10.0.0.1");
        request.addHeader("CF-Connecting-IP", "41.1.1.1");
        request.addHeader("X-Forwarded-For", "9.9.9.9");
        assertEquals("10.0.0.1", new ClientAddress(false).of(request));
        assertEquals("41.1.1.1", new ClientAddress(true).of(request));
    }
    @Test
    void ipv6_countsByItsNetwork(){
        assertEquals(ClientAddress.toKey("2a02:1:2:3::1"), ClientAddress.toKey("2a02:1:2:3:ffff:ffff:ffff:ffff"));
        assertNotEquals(ClientAddress.toKey("2a02:1:2:3::1"), ClientAddress.toKey("2a02:1:2:4::1"));
        assertEquals("41.1.1.1", ClientAddress.toKey("::ffff:41.1.1.1"));
        assertEquals("not:an:address", ClientAddress.toKey("not:an:address"));
    }
}
