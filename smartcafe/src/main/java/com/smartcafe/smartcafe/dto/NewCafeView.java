package com.smartcafe.smartcafe.dto;
// The only answer that carries the new password. Spring writes answers to its debug log, so toString leaves it out.
public record NewCafeView(PlatformCafe cafe,String email,String password){
    @Override
    public String toString(){
        return "NewCafeView[cafe="+cafe+", email="+email+"]";
    }
}
