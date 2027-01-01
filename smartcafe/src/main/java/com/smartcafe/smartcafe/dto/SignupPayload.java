package com.smartcafe.smartcafe.dto;
// website is a honeypot: people never see it, bots fill it.
public record SignupPayload(String cafeName,String ownerName,String phone,String email,String password,String website){}
