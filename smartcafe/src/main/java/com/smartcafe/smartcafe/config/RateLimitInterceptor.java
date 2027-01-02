package com.smartcafe.smartcafe.config;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import com.smartcafe.smartcafe.service.CurrentStaff;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
@Component
@RequiredArgsConstructor
public class RateLimitInterceptor implements HandlerInterceptor {
    private final RateLimiter rateLimiter;
    private final ClientAddress clientAddress;
    @Override
    public boolean preHandle(HttpServletRequest request,HttpServletResponse response,Object handler){
        RateLimited limited=handler instanceof HandlerMethod method?method.getMethodAnnotation(RateLimited.class):null;
        // The booking limit is for guests: a cashier who writes down phone bookings shares the cafe's address with them.
        if(limited!=null&&!(limited.value()==RateLimit.BOOKING&&CurrentStaff.isSignedIn())){
            rateLimiter.check(limited.value(), clientAddress.of(request));
        }
        return true;
    }
}
