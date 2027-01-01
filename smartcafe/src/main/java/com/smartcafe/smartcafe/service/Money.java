package com.smartcafe.smartcafe.service;
import java.math.BigDecimal;
import java.math.RoundingMode;
final class Money {
    static final BigDecimal ZERO=BigDecimal.ZERO.setScale(2);
    private Money(){
    }
    static BigDecimal of(Double value){
        return value==null?ZERO:round(BigDecimal.valueOf(value));
    }
    static BigDecimal round(BigDecimal value){
        return value.setScale(2, RoundingMode.HALF_UP);
    }
    static BigDecimal service(BigDecimal subtotal,double rate){
        return round(subtotal.multiply(BigDecimal.valueOf(rate)));
    }
}
