package com.smartcafe.smartcafe.config;

import jakarta.servlet.http.HttpServletResponse;
import lombok.AllArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
@AllArgsConstructor
public class SecurityConfig {
    private JwtAuthFilter Jwtauthfilter;
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception{
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .sessionManagement(session->session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex->ex
                        .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED))
                        .accessDeniedHandler((request,response,e)->response.setStatus(HttpServletResponse.SC_FORBIDDEN)))
                .authorizeHttpRequests(auth->auth
                        .requestMatchers(HttpMethod.OPTIONS,"/**").permitAll()
                        .requestMatchers("/error","/","/index.html","/favicon.ico").permitAll()
                        .requestMatchers(HttpMethod.POST,"/api/auth/login").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/category/getAllCategories").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/item/getAllCategories","/api/item/category/*","/api/item/image/*").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/tables/qr-codes").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET,"/api/tables","/api/tables/*").permitAll()
                        .requestMatchers(HttpMethod.POST,"/api/session/start/*").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/session/active/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST,"/api/cart/add/*/*").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/cart/*").permitAll()
                        .requestMatchers(HttpMethod.DELETE,"/api/cart/remove/*").permitAll()
                        .requestMatchers(HttpMethod.POST,"/api/orders/create/*","/api/orders/*/pay").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/orders").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET,"/api/orders/*","/api/orders/*/items").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/bookings/available-tables").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/bookings").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST,"/api/bookings","/api/bookings/create/*").permitAll()
                        .requestMatchers(HttpMethod.PUT,"/api/bookings/*/cancel","/api/bookings/*/status").permitAll()
                        .requestMatchers(HttpMethod.POST,"/api/category/addCategory","/api/item/addnewItem","/api/item/uploadImage","/api/tables/addTable").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT,"/api/category/updateCategory/*","/api/item/updateItem/*","/api/item/updateAvailability/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE,"/api/category/deleteCategory/*","/api/item/deleteItem/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT,"/api/orders/*/status","/api/orders/*/confirm-payment","/api/session/end/*").hasRole("ADMIN")
                        .anyRequest().authenticated())
                .addFilterBefore(Jwtauthfilter,UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
    @Bean
    public PasswordEncoder passwordEncoder(){
        return new BCryptPasswordEncoder();
    }
}
