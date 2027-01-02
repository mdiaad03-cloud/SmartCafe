package com.smartcafe.smartcafe.dto;
import java.time.LocalDate;
import java.util.List;
// What the platform owner sees of one cafe: totals only, nothing about its guests.
public record CafeActivity(Day today,double unpaidToday,int cancelledToday,List<Day> days,List<Item> topItems){
    public record Day(LocalDate date,double revenue,long orders){}
    public record Item(String name,String nameAr,long quantity){}
}
