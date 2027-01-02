package com.smartcafe.smartcafe.service;
import java.util.Set;
import com.smartcafe.smartcafe.exception.BusinessException;
public final class StaffRoles {
    private static final Set<String> ASSIGNABLE=Set.of("ADMIN","CASHIER","BARISTA");
    private StaffRoles(){
    }
    // Staff accounts are part of the PRO plan. On BASIC only the owner can sign in.
    public static boolean worksOnPlan(String role,String plan){
        return Plans.PRO.equals(plan)||"ADMIN".equals(role)||"SUPER_ADMIN".equals(role);
    }
    static String assignable(String role){
        if(role==null||!ASSIGNABLE.contains(role)){
            throw new BusinessException("invalid role");
        }
        return role;
    }
}
