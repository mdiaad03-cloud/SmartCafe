package com.smartcafe.smartcafe.config;

import com.smartcafe.smartcafe.service.JwtService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.AllArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
@AllArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {
    private JwtService Jwtservice;
    @Override
    protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain) throws ServletException,IOException{
        String header=request.getHeader("Authorization");
        if(header!=null&&header.startsWith("Bearer ")){
            String token=header.substring(7);
            if(Jwtservice.isTokenValied(token)){
                String email=Jwtservice.extractEmail(token);
                String role=Jwtservice.extractRole(token);
                if(email!=null&&role!=null){
                    SimpleGrantedAuthority authority=new SimpleGrantedAuthority("ROLE_"+role);
                    UsernamePasswordAuthenticationToken auth=new UsernamePasswordAuthenticationToken(email,null,List.of(authority));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                }
            }
        }
        chain.doFilter(request,response);
    }

}
