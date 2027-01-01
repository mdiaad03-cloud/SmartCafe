package com.smartcafe.smartcafe.dto;
import java.time.LocalDateTime;
import java.util.List;
import com.fasterxml.jackson.annotation.JsonFormat;
public record OrderView(Integer id,Integer number,String status,String paymentStatus,String paymentMethod,
    @JsonFormat(shape=JsonFormat.Shape.STRING,pattern="yyyy-MM-dd'T'HH:mm:ss.SSS'Z'") LocalDateTime createdAt,
    double subtotal,double serviceAmount,double total,Integer tableId,Integer tableNumber,String cancelReason,String cancelledBy,String paidBy,List<OrderItemView> items){}
