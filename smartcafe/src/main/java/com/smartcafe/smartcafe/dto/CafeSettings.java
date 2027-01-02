package com.smartcafe.smartcafe.dto;
import java.time.LocalDate;
public record CafeSettings(String slug,String name,String nameAr,String logo,String accentColor,double serviceRate,String phone,String instapayHandle,boolean bookingEnabled,boolean active,String plan,boolean trial,LocalDate paidUntil,long daysLeft,String status,String whatsapp,boolean dailyMessage){}
