package com.smartcafe.smartcafe.config;

import jakarta.servlet.http.HttpServletResponse;
import lombok.AllArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.io.IOException;

@Configuration
@EnableWebSecurity
@AllArgsConstructor
public class SecurityConfig {
    // SUPER_ADMIN also carries ROLE_ADMIN for its own cafe.
    private static final String[] STAFF={"ADMIN","CASHIER","BARISTA"};
    private static final String[] CASH_DESK={"ADMIN","CASHIER"};
    private JwtAuthFilter Jwtauthfilter;
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception{
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .sessionManagement(session->session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex->ex
                        .authenticationEntryPoint((request,response,e)->sendError(response,HttpServletResponse.SC_UNAUTHORIZED,"not signed in"))
                        .accessDeniedHandler((request,response,e)->sendError(response,HttpServletResponse.SC_FORBIDDEN,"not allowed")))
                .authorizeHttpRequests(auth->auth
                        .requestMatchers("/error","/","/index.html","/favicon.ico").permitAll()
                        // Everyone. The services check the cafe and the table session.
                        .requestMatchers(HttpMethod.POST,"/api/auth/login","/api/signup").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/cafe").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/category/getAllCategories").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/item/getAllCategories","/api/item/category/*","/api/item/image/*").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/tables/qr-codes").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET,"/api/tables","/api/tables/*").permitAll()
                        .requestMatchers(HttpMethod.POST,"/api/session/start/*","/api/session/start-by-code","/api/session/demo").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/session/bill").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/cart").permitAll()
                        .requestMatchers(HttpMethod.POST,"/api/cart/items").permitAll()
                        .requestMatchers(HttpMethod.PUT,"/api/cart/items/*").permitAll()
                        .requestMatchers(HttpMethod.DELETE,"/api/cart/items/*").permitAll()
                        .requestMatchers(HttpMethod.POST,"/api/orders","/api/orders/*/pay").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/orders/*").permitAll()
                        .requestMatchers(HttpMethod.POST,"/api/service-requests").permitAll()
                        .requestMatchers(HttpMethod.GET,"/api/bookings/available-tables").permitAll()
                        .requestMatchers(HttpMethod.POST,"/api/bookings").permitAll()
                        .requestMatchers(HttpMethod.PUT,"/api/bookings/*/cancel","/api/bookings/*/status").permitAll()
                        // All staff. The order service keeps cancelling and past days from baristas.
                        .requestMatchers(HttpMethod.GET,"/api/auth/me").hasAnyRole(STAFF)
                        .requestMatchers(HttpMethod.POST,"/api/auth/change-password").hasAnyRole(STAFF)
                        .requestMatchers(HttpMethod.PUT,"/api/auth/profile").hasAnyRole(STAFF)
                        .requestMatchers(HttpMethod.GET,"/api/orders","/api/service-requests").hasAnyRole(STAFF)
                        .requestMatchers(HttpMethod.PUT,"/api/orders/*/status","/api/service-requests/*/done").hasAnyRole(STAFF)
                        // Cash desk
                        .requestMatchers(HttpMethod.PUT,"/api/orders/*/confirm-payment","/api/session/end/*").hasAnyRole(CASH_DESK)
                        .requestMatchers(HttpMethod.GET,"/api/bookings","/api/session/codes").hasAnyRole(CASH_DESK)
                        .requestMatchers(HttpMethod.POST,"/api/session/open/*").hasAnyRole(CASH_DESK)
                        // Cafe owner
                        .requestMatchers(HttpMethod.POST,"/api/category/addCategory","/api/item/addnewItem","/api/item/uploadImage","/api/tables/addTable","/api/tables/*/rotate-qr","/api/staff").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT,"/api/category/updateCategory/*","/api/item/updateItem/*","/api/item/updateAvailability/*","/api/tables/*","/api/staff/*","/api/cafe/settings").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE,"/api/category/deleteCategory/*","/api/item/deleteItem/*","/api/tables/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET,"/api/cafe/settings","/api/item/costs","/api/staff","/api/reports/summary","/api/reports/orders.csv").hasRole("ADMIN")
                        // Platform owner
                        .requestMatchers(HttpMethod.GET,"/api/admin/overview","/api/admin/cafes","/api/admin/cafes/*/payments","/api/admin/cafes/*/activity","/api/admin/cafes/*/support").hasRole("SUPER_ADMIN")
                        .requestMatchers(HttpMethod.PUT,"/api/admin/cafes/*").hasRole("SUPER_ADMIN")
                        .requestMatchers(HttpMethod.POST,"/api/admin/cafes","/api/admin/cafes/*/payments","/api/admin/cafes/*/owner-access","/api/admin/cafes/*/support").hasRole("SUPER_ADMIN")
                        .anyRequest().denyAll())
                .addFilterBefore(Jwtauthfilter,UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
    private static void sendError(HttpServletResponse response,int status,String message) throws IOException{
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"error\":\""+message+"\"}");
    }
    @Bean
    public PasswordEncoder passwordEncoder(){
        return new BCryptPasswordEncoder();
    }
}
