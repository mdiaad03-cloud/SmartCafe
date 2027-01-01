package com.smartcafe.smartcafe.dto;
// The signed-in staff member, read from the database on every request.
public record StaffUser(Integer id,String name,String email,String role,Boolean active,Integer tokenVersion,Integer cafeId,String plan){
    public boolean isSuperAdmin(){
        return "SUPER_ADMIN".equals(role);
    }
    public boolean isAdmin(){
        return "ADMIN".equals(role)||isSuperAdmin();
    }
    public boolean isCashier(){
        return "CASHIER".equals(role);
    }
    public boolean isPro(){
        return "PRO".equals(plan);
    }
    // Shown on orders. Guests can see it, so it is never the email.
    public String displayName(){
        return name==null||name.isBlank()?role:name;
    }
}
