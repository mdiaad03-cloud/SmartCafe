package com.smartcafe.smartcafe.service;
final class MenuNames {
    private MenuNames(){
    }
    static String clean(String name){
        if(name==null||name.isBlank()){
            throw new RuntimeException("name is required");
        }
        return checkLength(name.strip());
    }
    static String cleanArabic(String nameAr){
        return nameAr==null?"":checkLength(nameAr.strip());
    }
    private static String checkLength(String name){
        if(name.length()>80){
            throw new RuntimeException("name must be at most 80 characters");
        }
        return name;
    }
}
