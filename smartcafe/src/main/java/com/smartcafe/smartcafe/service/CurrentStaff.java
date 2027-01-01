package com.smartcafe.smartcafe.service;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import com.smartcafe.smartcafe.dto.StaffUser;
import com.smartcafe.smartcafe.exception.BusinessException;
public final class CurrentStaff {
    private CurrentStaff(){
    }
    // Null when the request comes from a guest.
    public static StaffUser get(){
        Authentication auth=SecurityContextHolder.getContext().getAuthentication();
        return auth!=null&&auth.getPrincipal() instanceof StaffUser staff?staff:null;
    }
    public static boolean isSignedIn(){
        return get()!=null;
    }
    // Cancelling, past days and bookings are not for baristas.
    public static boolean isAdminOrCashier(){
        StaffUser staff=get();
        return staff!=null&&(staff.isAdmin()||staff.isCashier());
    }
    static void requirePro(){
        StaffUser staff=get();
        if(staff==null||!staff.isPro()){
            throw BusinessException.forbidden("upgrade your plan");
        }
    }
}
