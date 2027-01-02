package com.smartcafe.smartcafe.dto;
import java.time.LocalDate;
import java.time.LocalDateTime;
import com.fasterxml.jackson.annotation.JsonFormat;
public record PlatformCafe(Integer id,String slug,String name,String nameAr,String phone,String ownerName,String ownerEmail,String status,String plan,boolean trial,boolean active,LocalDate paidUntil,long daysLeft,
    @JsonFormat(shape=JsonFormat.Shape.STRING,pattern="yyyy-MM-dd'T'HH:mm:ss.SSS'Z'") LocalDateTime createdAt,
    long tables,long ordersLast30,
    @JsonFormat(shape=JsonFormat.Shape.STRING,pattern="yyyy-MM-dd'T'HH:mm:ss.SSS'Z'") LocalDateTime lastOrderAt,
    long ordersToday,double revenueToday,boolean hasOwner){}
