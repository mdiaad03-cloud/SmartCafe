package com.smartcafe.smartcafe.config;
import java.time.Duration;
import java.util.EnumMap;
import java.util.Map;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
// For example app.rate-limit.limits.booking.count=20 and app.rate-limit.limits.booking.per=1h
@Component
@ConfigurationProperties("app.rate-limit")
@Getter
@Setter
public class RateLimitProperties {
    private boolean enabled=true;
    private Map<RateLimit,Limit> limits=new EnumMap<>(Map.of(
        RateLimit.LOGIN, new Limit(10, Duration.ofMinutes(1)),
        RateLimit.LOGIN_EMAIL, new Limit(10, Duration.ofMinutes(15)),
        RateLimit.LOGIN_EMAIL_TOTAL, new Limit(60, Duration.ofMinutes(15)),
        RateLimit.SIGNUP, new Limit(5, Duration.ofHours(1)),
        RateLimit.SESSION, new Limit(60, Duration.ofMinutes(1)),
        RateLimit.BOOKING, new Limit(10, Duration.ofHours(1)),
        RateLimit.SERVICE_REQUEST, new Limit(20, Duration.ofMinutes(1)),
        RateLimit.ORDER, new Limit(30, Duration.ofMinutes(1)),
        RateLimit.UPLOAD, new Limit(30, Duration.ofMinutes(1))));
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Limit {
        private int count;
        private Duration per;
    }
}
