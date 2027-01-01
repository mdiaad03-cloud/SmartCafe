package com.smartcafe.smartcafe.dto;
// What guests may know about a cafe.
public record CafeInfo(String slug,String name,String nameAr,String logo,String accentColor,double serviceRate,String phone,String instapayHandle,boolean bookingEnabled,boolean active){}
