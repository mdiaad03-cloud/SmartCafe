package com.smartcafe.smartcafe.dto;
import java.time.LocalDate;
import java.time.LocalDateTime;
public record ReportOrder(Integer id,Integer number,LocalDate businessDate,LocalDateTime createdAt,Integer tableNumber,String status,String paymentStatus,String paymentMethod,Double subtotal,Double serviceAmount,Double total,String paidBy,String cancelledBy,String cancelReason){
    public boolean isCancelled(){
        return "CANCELLED".equals(status);
    }
    public boolean isPaid(){
        return "PAID".equals(paymentStatus)&&!isCancelled();
    }
}
