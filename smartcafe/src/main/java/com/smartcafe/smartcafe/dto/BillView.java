package com.smartcafe.smartcafe.dto;
import java.util.List;
public record BillView(Integer tableNumber,List<OrderView> orders,double subtotal,double service,double total,double paid,double due,List<Person> people){
    public record Person(String name,double subtotal,double service,double total){}
}
