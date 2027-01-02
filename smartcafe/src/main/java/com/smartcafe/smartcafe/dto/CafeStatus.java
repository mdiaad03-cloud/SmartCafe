package com.smartcafe.smartcafe.dto;
import java.time.LocalDate;
// daysLeft is negative after paidUntil has passed.
public record CafeStatus(Integer id,String slug,String name,String nameAr,String plan,boolean trial,boolean active,String status,LocalDate paidUntil,long daysLeft){}
