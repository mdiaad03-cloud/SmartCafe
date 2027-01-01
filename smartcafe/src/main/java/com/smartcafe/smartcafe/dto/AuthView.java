package com.smartcafe.smartcafe.dto;
import com.fasterxml.jackson.annotation.JsonInclude;
public record AuthView(@JsonInclude(JsonInclude.Include.NON_NULL) String token,String email,String name,String role,CafeStatus cafe){}
