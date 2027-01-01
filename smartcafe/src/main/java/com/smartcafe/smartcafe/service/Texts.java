package com.smartcafe.smartcafe.service;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.regex.Pattern;
import com.smartcafe.smartcafe.exception.BusinessException;
// Cleans and checks text that comes from outside.
final class Texts {
    private static final Pattern PHONE=Pattern.compile("[+0-9 ()-]{8,20}");
    private static final Pattern EMAIL=Pattern.compile("[a-z0-9._%+-]{1,64}@[a-z0-9-]+(\\.[a-z0-9-]+)*\\.[a-z]{2,24}");
    private Texts(){
    }
    static String clean(String value){
        return value==null?"":value.replaceAll("\\p{Cntrl}", " ").strip();
    }
    static String required(String value,int max,String field){
        String text=optional(value, max, field);
        if(text.isEmpty()){
            throw new BusinessException(field+" is required");
        }
        return text;
    }
    static String optional(String value,int max,String field){
        String text=clean(value);
        if(text.length()>max){
            throw new BusinessException(field+" must be at most "+max+" characters");
        }
        return text;
    }
    static String orNull(String text){
        return text.isEmpty()?null:text;
    }
    static String phone(String value){
        String phone=clean(value);
        long digits=phone.chars().filter(c->c>='0'&&c<='9').count();
        if(!PHONE.matcher(phone).matches()||digits<8||digits>15){
            throw new BusinessException("invalid phone number");
        }
        return phone;
    }
    static String normalizeEmail(String value){
        return clean(value).toLowerCase(Locale.ROOT);
    }
    static String email(String value){
        String email=normalizeEmail(value);
        if(email.length()>254||!EMAIL.matcher(email).matches()){
            throw new BusinessException("invalid email");
        }
        return email;
    }
    // BCrypt reads 72 bytes at most, so longer text (an Arabic letter is 2 bytes) is refused instead of cut.
    static String password(String value){
        if(value==null||value.length()<8||value.length()>72||value.getBytes(StandardCharsets.UTF_8).length>72){
            throw new BusinessException("password must be 8 to 72 characters");
        }
        return value;
    }
}
