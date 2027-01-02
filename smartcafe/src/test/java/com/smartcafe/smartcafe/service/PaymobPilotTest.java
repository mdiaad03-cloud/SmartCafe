package com.smartcafe.smartcafe.service;

import com.smartcafe.smartcafe.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.*;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ActiveProfiles("paymob-sandbox")
@TestPropertySource(properties={"spring.datasource.url=jdbc:h2:mem:paymobtest;DB_CLOSE_DELAY=-1"})
@Import(PaymobPilotTest.Fixtures.class)
class PaymobPilotTest extends IntegrationTest {
    static final JsonMapper JSON=JsonMapper.builder().build();
    static final String BUYER="""
        {"firstName":"Test","lastName":"Owner","phone":"01000000000","email":"test@example.org"}
        """;
    @TestConfiguration static class Fixtures {
        @Bean @Primary Stub stub(){return new Stub();}
    }
    static class Stub extends PaymobGateway {
        String ref;
        long amount;
        int merchant;
        List<Map<String,Object>> charges=List.of();
        Stub(){super(new MockEnvironment().withProperty("PAYMOB_SANDBOX_ORIGIN","https://sandbox.example.org"));}
        @Override String key(int m,String name){
            return switch(name){
                case "INTEGRATION" -> ""+(100+m);
                case "SECRET" -> "sk_test_"+m;
                case "PUBLIC" -> "pk_test_"+m;
                case "PRO_PLAN" -> "77";
                default -> "fixture"+m;
            };
        }
        @Override JsonNode send(String path,String header,Object body){
            if(path.equals("/api/auth/tokens"))return JSON.readTree("{\"token\":\"fixture\"}");
            if(path.endsWith("/transactions"))return JSON.valueToTree(Map.of("results",charges));
            if(path.endsWith("/cancel"))return JSON.readTree("{\"id\":200,\"state\":\"canceled\"}");
            assertEquals("/v1/intention/",path);
            var b=(Map<?,?>)body;
            ref=(String)b.get("special_reference");
            amount=(long)b.get("amount");
            merchant=Integer.parseInt(header.substring(header.lastIndexOf('_')+1));
            assertEquals(merchant==0,b.containsKey("subscription_plan_id"));
            return JSON.valueToTree(Map.of("intention_order_id",700+merchant,"client_secret","test_secret"));
        }
    }
    @Autowired Stub stub;
    static String sign(String text,int m)throws Exception{
        var mac=Mac.getInstance("HmacSHA512");
        mac.init(new SecretKeySpec(("fixture"+m).getBytes(),"HmacSHA512"));
        return HexFormat.of().formatHex(mac.doFinal(text.getBytes()));
    }
    Map<String,Object> charge(long order,long amount){
        var c=new HashMap<String,Object>();
        for(String name:List.of("is_auth","is_capture","is_refunded","is_voided","pending","error_occured","has_parent_transaction"))c.put(name,false);
        c.put("is_standalone_payment",true);
        c.put("is_3d_secure",true);
        c.put("success",true);
        c.put("created_at","2027-01-01");
        c.put("currency","EGP");
        c.put("owner",12);
        c.put("source_data",Map.of("pan","1234","sub_type","Visa","type","card"));
        c.put("id",order+1000);
        c.put("integration_id",100+stub.merchant);
        c.put("order",order);
        c.put("amount_cents",amount);
        return c;
    }
    void callback(long amount,int signer,int statusCode)throws Exception{
        long order=700+stub.merchant;
        var c=charge(order,amount);
        c.put("order",Map.of("id",order));
        var signed=amount+"2027-01-01EGPfalsefalse"+(order+1000)+(100+stub.merchant)
            +"truefalsefalsefalsetruefalse"+order+"12false1234Visacardtrue";
        mockMvc.perform(json(post("/api/paymob/notify/"+stub.ref).param("hmac",sign(signed,signer)),JSON.writeValueAsString(Map.of("obj",c))))
            .andExpect(status().is(statusCode));
    }
    @Test void separateMerchantAndWrongAmount()throws Exception{
        var cafe=newCafe();
        var guest=sitAt(cafe,1);
        String result=order(guest,addItem(cafe,"Tea",20),2,"Guest");
        int id=read(result,"$.id");
        String path="/api/paymob/orders/"+id;
        ok(as(guest,json(post(path),BUYER)));
        assertEquals(cafe.id().intValue(),stub.merchant);
        assertEquals(Math.round(PaymobPilotTest.<Number>read(result,"$.total").doubleValue()*100),stub.amount);
        callback(stub.amount,0,403);
        callback(stub.amount+1,stub.merchant,200);
        assertEquals("UNPAID",(String)read(ok(as(guest,get("/api/orders/"+id))),"$.paymentStatus"));
        callback(stub.amount,stub.merchant,200);
        callback(stub.amount,stub.merchant,200);
        assertEquals("PAID",(String)read(ok(as(guest,get("/api/orders/"+id))),"$.paymentStatus"));
    }
    @Test void consentRenewalReplayAndCancellation()throws Exception{
        var cafe=newCafe();
        var end=cafeRepository.findById(cafe.id()).orElseThrow().getPaidUntil();
        String consent="{\"buyer\":"+BUYER+",\"plan\":\"PRO\",\"recurring\":true}";
        mockMvc.perform(as(cafe.token(),json(post("/api/paymob/subscribe"),consent.replace("true","false")))).andExpect(status().isBadRequest());
        ok(as(cafe.token(),json(post("/api/paymob/subscribe"),consent)));
        assertEquals(0,stub.merchant);
        assertEquals(59900,stub.amount);
        callback(59900,0,200);
        stub.charges=List.of(charge(700,59900),charge(701,59900));
        String data=JSON.writeValueAsString(Map.of("hmac",sign("Successful Transactionfor200",0),"subscription_data",Map.of("id",200),"trigger_type","Successful Transaction"));
        ok(json(post("/api/paymob/renew"),data));
        ok(json(post("/api/paymob/renew"),data));
        assertEquals(end.plusMonths(1).plusMonths(1),cafeRepository.findById(cafe.id()).orElseThrow().getPaidUntil());
        ok(as(cafe.token(),post("/api/paymob/cancel")));
        ok(as(cafe.token(),post("/api/paymob/cancel")));
    }
}
