package com.smartcafe.smartcafe.service;

import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.core.env.Environment;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import com.smartcafe.smartcafe.exception.BusinessException;

@Component
@Profile("paymob-sandbox & !prod")
public class PaymobGateway {
    private final Environment env;
    private final JsonMapper json = JsonMapper.builder().build();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
        .followRedirects(HttpClient.Redirect.NEVER).build();

    public PaymobGateway(Environment env) { this.env=env; }

    static final String BASE="https://accept.paymob.com";
    static final String[] SIGNED={"amount_cents","created_at","currency","error_occured",
        "has_parent_transaction","id","integration_id","is_3d_secure","is_auth","is_capture",
        "is_refunded","is_standalone_payment","is_voided","order.id","owner","pending",
        "source_data.pan","source_data.sub_type","source_data.type","success"};

    public record Buyer(String firstName,String lastName,String phone,String email) {
        Map<String,String> fields(){
            if(firstName==null || firstName.isBlank() || firstName.length()>50 ||
                lastName==null || lastName.isBlank() || lastName.length()>50 ||
                email==null || !email.matches("[^@ ]+@[^@ ]+[.][^@ ]+") || email.length()>150 ||
                phone==null || !phone.matches("[+]?[0-9]{10,15}"))
                throw new BusinessException("invalid billing information");
            return Map.of("first_name",firstName,"last_name",lastName,"email",email,"phone_number",phone,"country","EG");
        }
    }

    // The merchant is selected exclusively by the authenticated server context.
    String key(int merchant,String name) {
        String prefix=merchant==0?"PAYMOB_PLATFORM_":"PAYMOB_CAFE_"+merchant+"_";
        String value=env.getProperty(prefix+name);
        if(value==null || value.isBlank()) throw new BusinessException("merchant not configured");
        return value;
    }

    long integration(int merchant){return Long.parseLong(key(merchant,"INTEGRATION"));}
    long plan(String plan){return Long.parseLong(key(0,plan+"_PLAN"));}
    String origin(){
        String url=env.getRequiredProperty("PAYMOB_SANDBOX_ORIGIN");
        if(!url.matches("https://[a-zA-Z0-9.-]+") || url.contains("smartcafe-web.smartcafe-frontend.workers.dev"))
            throw new BusinessException("separate sandbox origin required");
        return url;
    }

    record Checkout(long order,String url){}
    Checkout start(int merchant,long cents,String ref,Buyer buyer,String plan,String back){
        String secret=key(merchant,"SECRET"),pub=key(merchant,"PUBLIC");
        if(!secret.matches("(egy_)?sk_test_[a-zA-Z0-9_-]+") || !pub.matches("(egy_)?pk_test_[a-zA-Z0-9_-]+"))
            throw new BusinessException("test credentials required");
        key(merchant,"HMAC");
        var body=new HashMap<String,Object>();
        body.put("amount",cents);
        body.put("currency","EGP");
        body.put("payment_methods",List.of(integration(merchant)));
        body.put("special_reference",ref);
        body.put("billing_data",buyer.fields());
        body.put("notification_url",origin()+"/api/paymob/notify/"+ref);
        body.put("redirection_url",origin()+back);
        if(plan!=null){
            if(merchant!=0) throw new BusinessException("invalid subscription merchant");
            key(0,"API_KEY");
            body.put("subscription_plan_id",plan(plan));
        } else if(merchant==0) throw new BusinessException("missing subscription plan");
        var result=send("/v1/intention/","Token "+secret,body);
        long id=result.path("intention_order_id").asLong(0);
        String client=result.path("client_secret").asString("");
        if(id<1 || !client.matches("[a-zA-Z0-9_-]+")) throw new BusinessException("invalid gateway response");
        return new Checkout(id,BASE+"/unifiedcheckout/?publicKey="+pub+"&clientSecret="+client);
    }

    JsonNode subscription(long id,boolean cancel){
        String token=send("/api/auth/tokens",null,Map.of("api_key",key(0,"API_KEY"))).path("token").asString("");
        if(token.isBlank()) throw new BusinessException("provider authentication failed");
        return send("/api/acceptance/subscriptions/"+id+(cancel?"/cancel":"/transactions"),
                    "Bearer "+token,cancel?Map.of():null);
    }

    JsonNode send(String path,String auth,Object body){
        try {
            var b=HttpRequest.newBuilder(URI.create(BASE+path)).timeout(Duration.ofSeconds(12));
            if(auth!=null)b.header("Authorization",auth);
            if(body!=null)b.header("Content-Type","application/json").POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
            var response=http.send(b.build(),HttpResponse.BodyHandlers.ofString());
            if(response.statusCode()/100==2)return json.readTree(response.body());
        } catch(InterruptedException e){Thread.currentThread().interrupt();}
          catch(Exception ignored){ /* Avoid exposing payment or credential data. */ }
        throw new BusinessException("provider request failed");
    }

    void verifyTransaction(int merchant,JsonNode obj,String signature){
        var text=new StringBuilder();
        for(String field:SIGNED){
            JsonNode node=obj;
            for(String part:field.split("[.]"))node=node.path(part);
            if(node.isMissingNode() || node.isContainer() || node.isNull()) throw BusinessException.forbidden("missing signed field");
            text.append(node.asString());
        }
        verify(merchant,text.toString(),signature);
    }
    void verify(int merchant,String text,String signature){
        if(signature==null || !signature.matches("[0-9a-fA-F]{128}"))throw BusinessException.forbidden("invalid signature");
        try{
            Mac mac=Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(key(merchant,"HMAC").getBytes(StandardCharsets.UTF_8),"HmacSHA512"));
            if(!MessageDigest.isEqual(mac.doFinal(text.getBytes(StandardCharsets.UTF_8)),HexFormat.of().parseHex(signature)))
                throw BusinessException.forbidden("invalid signature");
        }catch(java.security.GeneralSecurityException e){throw new IllegalStateException("authentication unavailable");}
    }
}
