package com.smartcafe.smartcafe;
import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import com.smartcafe.smartcafe.service.JwtServiceImpl;
public class StartupRulesTest {
    private final ApplicationContextRunner runner=new ApplicationContextRunner().withBean(JwtServiceImpl.class);
    @Test
    void app_doesNotStart_withoutAGoodJwtSecret(){
        for(String secret:new String[]{"", " ".repeat(40), "only-31-bytes-long-secret-aaaaa"}){
            runner.withPropertyValues("app.jwt.secret="+secret).run(context->assertTrue(hasCause(context.getStartupFailure(), "app.jwt.secret")));
        }
        runner.run(context->assertTrue(hasCause(context.getStartupFailure(), "app.jwt.secret")));
        runner.withPropertyValues("app.jwt.secret="+"x".repeat(32)).run(context->assertNull(context.getStartupFailure()));
    }
    private boolean hasCause(Throwable error,String text){
        for(;error!=null;error=error.getCause()){
            if(error instanceof IllegalStateException&&error.getMessage().contains(text)){
                return true;
            }
        }
        return false;
    }
}
