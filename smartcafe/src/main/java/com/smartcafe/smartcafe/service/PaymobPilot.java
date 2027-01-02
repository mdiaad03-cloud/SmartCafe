package com.smartcafe.smartcafe.service;

import com.smartcafe.smartcafe.dto.PaymentPayload;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.repository.OrderRepository;
import com.smartcafe.smartcafe.tenant.TenantContext;
import jakarta.annotation.PostConstruct;
import java.math.BigDecimal;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@Profile("paymob-sandbox & !prod")
@RequestMapping("/api/paymob")
@RequiredArgsConstructor
public class PaymobPilot {
    private final PaymobGateway gateway;
    private final JdbcTemplate sql;
    private final OrderService orders;
    private final OrderRepository orderRepo;
    private final PlatformService platform;
    private final CafeService cafes;
    private final TransactionTemplate tx;

    @PostConstruct void init(){
        sql.execute("""
            create table if not exists pm_checkout (
                ref varchar(36) primary key, cafe integer not null, sale integer not null,
                merchant integer not null, cents bigint not null, plan_code varchar(8),
                provider_order bigint, subscription_id bigint unique, cancelled boolean default false,
                consent_at timestamp, unique(cafe,sale), unique(merchant,provider_order))
            """);
        sql.execute("""
            create table if not exists pm_receipt (
                merchant integer not null, transaction_id bigint not null, ref varchar(36) not null,
                provider_order bigint not null, primary key(merchant,transaction_id),unique(merchant,provider_order))
            """);
    }
    public record Consent(PaymobGateway.Buyer buyer,boolean recurring,String plan){}
    record Attempt(String ref,int cafe,int sale,int merchant,long cents,String plan,long provider,long subscription,boolean cancelled){}
    private Attempt byRef(String ref,boolean lock){
        return sql.query("select * from pm_checkout where ref=?"+(lock?" for update":""),
          (r,n)->new Attempt(ref,r.getInt("cafe"),r.getInt("sale"),r.getInt("merchant"),r.getLong("cents"),
            r.getString("plan_code"),r.getLong("provider_order"),r.getLong("subscription_id"),r.getBoolean("cancelled")),ref)
          .stream().findFirst().orElseThrow(()->BusinessException.notFound("unknown checkout"));
    }
    private static long cents(double total){return BigDecimal.valueOf(total).movePointRight(2).longValueExact();}

    @PostMapping("/orders/{id}")
    public Map<String,String> checkout(@PathVariable int id,@RequestHeader("X-Session-Token") String session,
                                      @RequestBody PaymobGateway.Buyer buyer){
        if(CurrentStaff.isSignedIn() || id<=0)throw BusinessException.forbidden("guest session required");
        var order=orders.getOrder(id,session);
        var cafe=cafes.checkAcceptingOrders();
        if(!"UNPAID".equals(order.paymentStatus()) || "CANCELLED".equals(order.status()))
            throw BusinessException.conflict("order unavailable");
        return start(cafe.getId(),id,cents(order.total()),buyer,null);
    }

    @PostMapping("/subscribe")
    public Map<String,String> subscribe(@RequestBody Consent request){
        var cafe=cafes.getCurrentCafe();
        if(!request.recurring() || !Plans.isPlan(request.plan()) || !request.plan().equals(cafe.getPlan())
                || "SUSPENDED".equals(cafe.getStatus()))
            throw new BusinessException("current plan and explicit consent required");
        return start(cafe.getId(),0,cents(Plans.price(cafe.getPlan())),request.buyer(),cafe.getPlan());
    }
    private Map<String,String> start(int cafe,int sale,long amount,PaymobGateway.Buyer buyer,String plan){
        if(amount<=0 || buyer==null)throw new BusinessException("invalid checkout");
        buyer.fields();
        int merchant=sale==0?0:cafe;
        gateway.integration(merchant);
        String ref=UUID.randomUUID().toString();
        // Persist a unique reservation before contacting Paymob. Ambiguous failures require review.
        try{
            sql.update("insert into pm_checkout(ref,cafe,sale,merchant,cents,plan_code,consent_at) values(?,?,?,?,?,?,?)",
                ref,cafe,sale,merchant,amount,plan,plan==null?null:java.sql.Timestamp.from(java.time.Instant.now()));
        }catch(org.springframework.dao.DuplicateKeyException ex){
            throw BusinessException.conflict("checkout already initiated");
        }
        var checkout=gateway.start(merchant,amount,ref,buyer,plan,sale==0?"/dashboard/settings":"/order/"+sale);
        sql.update("update pm_checkout set provider_order=? where ref=?",checkout.order(),ref);
        return Map.of("checkoutUrl",checkout.url());
    }

    @PostMapping("/notify/{ref}")
    public void notifyPayment(@PathVariable String ref,@RequestParam String hmac,@RequestBody JsonNode data){
        var a=byRef(ref,false);
        var obj=data.path("obj");
        gateway.verifyTransaction(a.merchant,obj,hmac);
        if(a.provider<=0 || obj.path("order").path("id").asLong(0)!=a.provider)
            throw BusinessException.forbidden("incorrect order");
        if(valid(a,obj))settle(a,a.provider,obj.path("id").asLong(0),0);
    }
    private boolean valid(Attempt a,JsonNode obj){
        return obj.path("id").asLong(0)>0 && obj.path("success").asBoolean(false)
            && !obj.path("pending").asBoolean(true) && !obj.path("is_refunded").asBoolean(true)
            && !obj.path("is_voided").asBoolean(true) && !obj.path("is_auth").asBoolean(true)
            && !obj.path("error_occured").asBoolean(false) && !obj.path("is_refund").asBoolean(false)
            && !obj.path("is_void").asBoolean(false) && obj.path("amount_cents").asLong(0)==a.cents
            && "EGP".equals(obj.path("currency").asString("")) && obj.path("integration_id").asLong(0)==gateway.integration(a.merchant);
    }

    // The subscription event signs only the action and subscription ID. Read charges back from Paymob.
    @PostMapping("/renew")
    public void renewal(@RequestBody JsonNode payload){
        long id=payload.path("subscription_data").path("id").asLong(0);
        String action=payload.path("trigger_type").asString("");
        gateway.verify(0,action+"for"+id,payload.path("hmac").asString(""));
        if(id<1 || !Set.of("Subscription Created","Successful Transaction").contains(action))return;
        JsonNode list=gateway.subscription(id,false).path("results");
        if(!list.isArray())throw new BusinessException("invalid charge history");
        var refs=sql.queryForList("select ref from pm_checkout where subscription_id=?",String.class,id);
        if(refs.isEmpty()){
            for(var charge:list){
                long first=charge.path("order").asLong(0);
                var found=sql.queryForList("select ref from pm_checkout where merchant=0 and provider_order=? and subscription_id is null",String.class,first);
                if(!found.isEmpty() && valid(byRef(found.get(0),false),charge))refs.add(found.get(0));
            }
            if(refs.size()!=1)throw BusinessException.conflict("cannot match enrollment");
            sql.update("update pm_checkout set subscription_id=? where ref=? and subscription_id is null",id,refs.get(0));
        }
        Attempt a=byRef(refs.get(0),false);
        for(var charge:list){
            long order=charge.path("order").asLong(0);
            if(order>0 && valid(a,charge))settle(a,order,charge.path("id").asLong(0),id);
        }
    }
    private void settle(Attempt attempt,long providerOrder,long transaction,long subscription){
        TenantContext.run(attempt.cafe,()->tx.executeWithoutResult(status->{
            Attempt a=byRef(attempt.ref,true);
            if(a.cancelled || (subscription!=0 && subscription!=a.subscription))throw BusinessException.conflict("review enrollment");
            if(sql.queryForObject("select count(*) from pm_receipt where merchant=? and provider_order=?",Integer.class,a.merchant,providerOrder)>0)return;
            sql.update("insert into pm_receipt(merchant,transaction_id,ref,provider_order) values(?,?,?,?)",a.merchant,transaction,a.ref,providerOrder);
            if(a.sale==0){
                if(!a.plan.equals(cafes.lockCurrentCafe().getPlan()))throw BusinessException.conflict("review plan change");
                platform.addPayment(a.cafe,new PaymentPayload(1,a.cents/100.0,"CARD","Paymob sandbox "+transaction));
            }else{
                var sale=orderRepo.findLockedById(a.sale).orElseThrow();
                if(!"UNPAID".equals(sale.getPaymentStatus()) || "CANCELLED".equals(sale.getStatus()) || cents(sale.getTotal())!=a.cents)
                    throw BusinessException.conflict("manual reconciliation required");
                sale.setPaymentStatus("PAID");
                sale.setPaymentMethod("CARD");
                sale.setPaidBy("Paymob sandbox");
            }
        }));
    }

    @PostMapping("/cancel")
    public void cancel(){
        var refs=sql.queryForList("select ref from pm_checkout where cafe=? and sale=0",String.class,TenantContext.get());
        if(refs.isEmpty())throw BusinessException.notFound("no enrollment");
        var a=byRef(refs.get(0),false);
        if(a.cancelled)return;
        if(a.subscription==0)throw BusinessException.conflict("enrollment not confirmed");
        var result=gateway.subscription(a.subscription,true);
        if(result.path("id").asLong(0)!=a.subscription || !"canceled".equalsIgnoreCase(result.path("state").asString("")))
            throw BusinessException.conflict("cancellation not confirmed");
        sql.update("update pm_checkout set cancelled=true where ref=?",a.ref);
    }
}
