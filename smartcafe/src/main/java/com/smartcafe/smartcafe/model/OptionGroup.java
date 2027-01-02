package com.smartcafe.smartcafe.model;
import java.util.List;
public record OptionGroup(String id,String name,String nameAr,boolean required,boolean multiple,List<OptionChoice> choices){}
