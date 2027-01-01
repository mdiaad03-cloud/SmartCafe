package com.smartcafe.smartcafe.dto;
import java.util.List;
import com.smartcafe.smartcafe.model.ChosenOption;
public record CartItemView(Integer id,int quantity,String note,String addedBy,double unitPrice,List<ChosenOption> options,CartMenuItem menuItem){
    public record CartMenuItem(Integer id,String name,String nameAr,String image,double price,boolean available){}
}
