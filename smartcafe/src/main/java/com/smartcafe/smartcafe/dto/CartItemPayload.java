package com.smartcafe.smartcafe.dto;
import java.util.List;
public record CartItemPayload(Integer menuItemId,Integer quantity,String note,String addedBy,List<String> choiceIds){}
