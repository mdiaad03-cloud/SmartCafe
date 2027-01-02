package com.smartcafe.smartcafe.dto;
// The only answer that carries the new password. Spring writes answers to its debug log, so toString leaves it out.
public record OwnerAccessView(String email,String password){
    @Override
    public String toString(){
        return "OwnerAccessView[email="+email+"]";
    }
}
