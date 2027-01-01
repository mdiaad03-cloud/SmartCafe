package com.smartcafe.smartcafe.config;
import static org.junit.jupiter.api.Assertions.*;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import com.smartcafe.smartcafe.exception.BusinessException;
public class GlobalExceptionHandlerTest {
    private final GlobalExceptionHandler handler=new GlobalExceptionHandler();
    private final MockHttpServletRequest request=new MockHttpServletRequest("POST", "/api/session/start/secret-token");
    @Test
    void unexpectedErrors_neverShowTheirMessage(){
        for(Exception ex:new Exception[]{new RuntimeException("order not found in jdbc:postgresql://secret"), new IllegalStateException("x"), new NullPointerException("y")}){
            var response=handler.handleException(ex, request);
            assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
            assertEquals(Map.of("error", "something went wrong"), response.getBody());
        }
    }
    @Test
    void conflictsAndBusinessErrors_haveTheirStatus(){
        for(Exception ex:new Exception[]{new DataIntegrityViolationException("Key (email)=(a@b.test) already exists"), new CannotAcquireLockException("x"), new ObjectOptimisticLockingFailureException("x", 1)}){
            var response=handler.handleConflict(ex, request);
            assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
            assertEquals(Map.of("error", "please try again"), response.getBody());
        }
        // The status comes from the error itself, not from words in its text.
        assertEquals(HttpStatus.BAD_REQUEST, handler.handleBusinessException(new BusinessException("not found is sold out")).getStatusCode());
        assertEquals(HttpStatus.NOT_FOUND, handler.handleBusinessException(BusinessException.notFound("x")).getStatusCode());
    }
}
