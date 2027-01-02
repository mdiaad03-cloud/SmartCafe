package com.smartcafe.smartcafe.dto;
import java.time.LocalDateTime;
import com.fasterxml.jackson.annotation.JsonFormat;
public record ServiceRequestView(Integer id,String type,Integer tableNumber,
    @JsonFormat(shape=JsonFormat.Shape.STRING,pattern="yyyy-MM-dd'T'HH:mm:ss.SSS'Z'") LocalDateTime createdAt){}
