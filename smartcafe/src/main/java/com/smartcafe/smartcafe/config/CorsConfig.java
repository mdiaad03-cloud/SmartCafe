package com.smartcafe.smartcafe.config;
import java.time.Duration;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
@Configuration
public class CorsConfig {
    @Value("${app.cors.allowed-origins:http://localhost:*,http://192.168.*:*,http://10.*:*}")
    private List<String> allowedOrigins;
    // Spring Security applies this bean to every response, also to its own 401 and 403.
    // Without the header the browser hides those from the site, and an expired login is never noticed.
    @Bean
    public CorsConfigurationSource corsConfigurationSource(){
        CorsConfiguration cors=new CorsConfiguration();
        cors.setAllowedOriginPatterns(allowedOrigins);
        cors.setAllowedMethods(List.of("GET","POST","PUT","DELETE"));
        cors.setAllowedHeaders(List.of("Authorization","Content-Type","X-Session-Token","X-Cafe"));
        cors.setMaxAge(Duration.ofHours(1));
        UrlBasedCorsConfigurationSource source=new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**",cors);
        return source;
    }
}
