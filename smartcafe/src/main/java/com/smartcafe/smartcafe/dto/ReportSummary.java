package com.smartcafe.smartcafe.dto;
import java.time.LocalDate;
import java.util.List;
public record ReportSummary(LocalDate from,LocalDate to,double revenue,int ordersCount,int paidCount,double averageOrder,double unpaidTotal,double serviceTotal,int cancelledCount,double cancelledTotal,
    List<MethodTotal> byMethod,List<DayTotal> byDay,List<HourCount> byHour,List<TopItem> topItems,List<Cancellation> cancellations,Previous previous,Double profit,long uncostedCount){
    public record MethodTotal(String method,double total,int count){}
    public record DayTotal(LocalDate date,double total,int count){}
    public record HourCount(int hour,int count){}
    public record TopItem(String name,String nameAr,long quantity,double total){}
    public record Cancellation(Integer number,LocalDate date,double total,String by,String reason){}
    public record Previous(double revenue,int ordersCount){}
}
