package com.smartcafe.smartcafe.exception;
import org.springframework.http.HttpStatus;
import lombok.Getter;
// An expected error whose message is safe to show to the caller.
@Getter
public class BusinessException extends RuntimeException {
    private final HttpStatus status;
    public BusinessException(String message){
        this(HttpStatus.BAD_REQUEST, message);
    }
    public BusinessException(HttpStatus status,String message){
        super(message);
        this.status=status;
    }
    public static BusinessException notFound(String message){
        return new BusinessException(HttpStatus.NOT_FOUND, message);
    }
    public static BusinessException forbidden(String message){
        return new BusinessException(HttpStatus.FORBIDDEN, message);
    }
    public static BusinessException conflict(String message){
        return new BusinessException(HttpStatus.CONFLICT, message);
    }
}
