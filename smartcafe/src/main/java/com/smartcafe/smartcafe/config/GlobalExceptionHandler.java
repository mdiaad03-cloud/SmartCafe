package com.smartcafe.smartcafe.config;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.ServletRequestBindingException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.HandlerMapping;
import com.smartcafe.smartcafe.exception.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
@RestControllerAdvice
public class GlobalExceptionHandler {
    private static final Logger log=LoggerFactory.getLogger(GlobalExceptionHandler.class);
    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<Map<String, String>> handleBusinessException(BusinessException ex){
        return error(ex.getStatus(), ex.getMessage());
    }
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, String>> handleMaxUploadSizeExceededException(MaxUploadSizeExceededException ex){
        return error(HttpStatus.BAD_REQUEST, "image must be at most 500 KB");
    }
    @ExceptionHandler({HttpMessageNotReadableException.class,MethodArgumentTypeMismatchException.class,ServletRequestBindingException.class,MissingServletRequestPartException.class,MultipartException.class})
    public ResponseEntity<Map<String, String>> handleInvalidRequest(Exception ex){
        return error(HttpStatus.BAD_REQUEST, "invalid request");
    }
    // Two requests changed the same thing at the same time. The cause is not logged: it can hold personal data.
    @ExceptionHandler({ConcurrencyFailureException.class,DataIntegrityViolationException.class})
    public ResponseEntity<Map<String, String>> handleConflict(Exception ex,HttpServletRequest request){
        log.warn("{} on {} {}", ex.getClass().getSimpleName(), request.getMethod(), pattern(request));
        return error(HttpStatus.CONFLICT, "please try again");
    }
    @ExceptionHandler(AsyncRequestNotUsableException.class)
    public void handleClientGone(){
    }
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, String>> handleException(Exception ex,HttpServletRequest request){
        // Spring's own errors, like an unknown path or a wrong method, know their status.
        if(ex instanceof ErrorResponse response&&!response.getStatusCode().is5xxServerError()){
            return error(response.getStatusCode(), response.getStatusCode().value()==404?"not found":"invalid request");
        }
        log.error("Unexpected error on {} {}", request.getMethod(), pattern(request), ex);
        return error(HttpStatus.INTERNAL_SERVER_ERROR, "something went wrong");
    }
    // The path pattern, never the real path: that can hold a table or session token.
    private static Object pattern(HttpServletRequest request){
        return request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
    }
    private static ResponseEntity<Map<String, String>> error(HttpStatusCode status,String message){
        return ResponseEntity.status(status).body(Map.of("error", message));
    }
}
