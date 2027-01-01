package com.smartcafe.smartcafe.config;

import com.smartcafe.smartcafe.dto.StaffUser;
import com.smartcafe.smartcafe.tenant.TenantContext;
import com.smartcafe.smartcafe.tenant.TenantLookup;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

// Signs staff in from the bearer token and decides which cafe the request works for.
// It runs before Hibernate opens the request's session, which takes its tenant from TenantContext.
@Component
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {
    private static final List<RequestMatcher> QR_PATHS=List.of(
        PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.GET,"/api/tables/{qrToken}"),
        PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST,"/api/session/start/{qrToken}"));
    private final TenantLookup tenantLookup;
    @Override
    protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain) throws ServletException,IOException{
        try{
            TenantContext.set(TenantContext.NONE);
            TenantContext.set(findCafe(request));
            chain.doFilter(request,response);
        }finally{
            TenantContext.clear();
        }
    }
    private Integer findCafe(HttpServletRequest request){
        String header=request.getHeader("Authorization");
        if(header!=null&&header.startsWith("Bearer ")){
            Optional<StaffUser> staff=tenantLookup.findStaff(header.substring(7));
            if(staff.isPresent()){
                signIn(staff.get());
                return staff.get().cafeId();
            }
        }
        for(RequestMatcher path:QR_PATHS){
            RequestMatcher.MatchResult match=path.matcher(request);
            if(match.isMatch()){
                Optional<Integer> cafeId=tenantLookup.findCafeByQrToken(match.getVariables().get("qrToken"));
                if(cafeId.isPresent()){
                    return cafeId.get();
                }
            }
        }
        return byHeader(request,"X-Session-Token").flatMap(tenantLookup::findCafeBySession)
            .or(()->byHeader(request,"X-Cafe").flatMap(tenantLookup::findCafeBySlug))
            .orElse(TenantContext.NONE);
    }
    private Optional<String> byHeader(HttpServletRequest request,String name){
        return Optional.ofNullable(request.getHeader(name)).filter(value->!value.isBlank());
    }
    private void signIn(StaffUser staff){
        List<SimpleGrantedAuthority> authorities=new ArrayList<>();
        authorities.add(new SimpleGrantedAuthority("ROLE_"+staff.role()));
        if(staff.isSuperAdmin()){
            authorities.add(new SimpleGrantedAuthority("ROLE_ADMIN"));
        }
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(staff,null,authorities));
    }

}
