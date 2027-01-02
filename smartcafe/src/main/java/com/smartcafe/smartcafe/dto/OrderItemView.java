package com.smartcafe.smartcafe.dto;
import java.util.List;
import com.smartcafe.smartcafe.model.ChosenOption;
public record OrderItemView(Integer id,String name,String nameAr,int quantity,double unitPrice,String note,String addedBy,List<ChosenOption> options,String image){}
