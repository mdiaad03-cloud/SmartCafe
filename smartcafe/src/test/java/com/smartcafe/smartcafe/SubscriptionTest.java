package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.time.LocalDate;
import java.util.List;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import com.jayway.jsonpath.JsonPath;
import com.smartcafe.smartcafe.service.CafeClock;
public class SubscriptionTest extends IntegrationTest {
    private static LocalDate today(){
        return LocalDate.now(CafeClock.ZONE);
    }
    private MockHttpServletRequestBuilder payment(TestCafe cafe,String body) throws Exception{
        return as(superAdmin(), json(post("/api/admin/cafes/"+cafe.id()+"/payments"), body));
    }
    @Test
    void graceDays_areCairoDays() throws Exception{
        TestCafe cafe=newCafe();
        LocalDate end=LocalDate.of(2027, 3, 10);
        changeCafe(cafe.id(), c->c.setPaidUntil(end));
        for(int day=-1;day<=4;day++){
            clock.set(end.plusDays(day).atTime(23, 59));
            mockMvc.perform(as(cafe.token(), get("/api/auth/me")))
                .andExpect(jsonPath("$.cafe.daysLeft").value(-day))
                .andExpect(jsonPath("$.cafe.active").value(day<=3))
                .andExpect(jsonPath("$.cafe.status").value("ACTIVE"));
            mockMvc.perform(get("/api/cafe").header("X-Cafe", cafe.slug())).andExpect(jsonPath("$.active").value(day<=3));
        }
    }
    @Test
    void endedOrSuspendedCafe_blocksGuestWritesOnly() throws Exception{
        for(boolean suspended:new boolean[]{false, true}){
            TestCafe cafe=newCafe();
            String cashier=newStaff(cafe, "CASHIER");
            Integer itemId=addItem(cafe, "Tea", 10);
            Guest guest=sitAt(cafe, 1);
            Integer orderId=read(order(guest, itemId, 1, "A"), "$.id");
            Integer cartItemId=read(ok(addToCart(guest, itemId, 1, "A")), "$.id");
            String qr=qrToken(cafe, 1);
            String booking=ok(json(post("/api/bookings"), bookingJson(guest.tableId(), tomorrow(), "18:00", "20:00", 2)).header("X-Cafe", cafe.slug()));
            if(suspended){
                ok(as(superAdmin(), json(put("/api/admin/cafes/"+cafe.id()), "{\"status\":\"SUSPENDED\"}")));
            }else{
                endSubscription(cafe);
            }
            List<Supplier<MockHttpServletRequestBuilder>> writes=List.of(
                ()->post("/api/session/start/"+qr),
                ()->addToCart(guest, itemId, 1, "A"),
                ()->as(guest, put("/api/cart/items/"+cartItemId).param("quantity", "2")),
                ()->as(guest, delete("/api/cart/items/"+cartItemId)),
                ()->as(guest, post("/api/orders")),
                ()->as(guest, post("/api/orders/"+orderId+"/pay").param("method", "CASH")),
                ()->as(guest, json(post("/api/service-requests"), "{\"type\":\"BILL\"}")),
                ()->json(post("/api/bookings"), bookingJson(guest.tableId(), tomorrow(), "10:00", "11:00", 2)).header("X-Cafe", cafe.slug()),
                ()->put("/api/bookings/"+read(booking, "$.id")+"/cancel").param("cancelToken", (String)read(booking, "$.cancelToken")).header("X-Cafe", cafe.slug()));
            for(Supplier<MockHttpServletRequestBuilder> write:writes){
                fails(423, "cafe is not accepting orders", write.get());
            }
            // Reading goes on, also for someone who scans the code now.
            mockMvc.perform(get("/api/tables/"+qr)).andExpect(status().isOk()).andExpect(jsonPath("$.cafeSlug").value(cafe.slug()));
            mockMvc.perform(get("/api/cafe").header("X-Cafe", cafe.slug())).andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));
            mockMvc.perform(get("/api/item/getAllCategories").header("X-Cafe", cafe.slug())).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(1)));
            mockMvc.perform(as(guest, get("/api/cart"))).andExpect(jsonPath("$[0].quantity").value(1));
            ok(as(guest, get("/api/orders/"+orderId)));
            ok(as(guest, get("/api/session/bill")));
            // Staff finish what is open.
            ok(as(cashier, put("/api/orders/"+orderId+"/status").param("status", "DELIVERED")));
            ok(as(cashier, put("/api/orders/"+orderId+"/confirm-payment")));
            ok(as(cashier, put("/api/session/end/"+guest.tableId())));
            ok(as(cashier, put("/api/bookings/"+read(booking, "$.id")+"/cancel")));
            ok(as(cafe.token(), json(put("/api/cafe/settings"), "{\"name\":\"Still mine\",\"serviceRate\":0.1}")));
        }
    }
    @Test
    void suspendedCafe_blocksStaffToo_expiredCafeDoesNot() throws Exception{
        for(boolean suspended:new boolean[]{true, false}){
            TestCafe cafe=newCafe();
            String cashier=newStaff(cafe, "CASHIER");
            Integer itemId=addItem(cafe, "Tea", 10);
            String qr=qrToken(cafe, 1);
            Guest guest=sitAt(cafe, 1);
            Guest leaving=sitAt(cafe, 2);
            Integer openOrder=read(order(leaving, itemId, 1, "A"), "$.id");
            List<Supplier<MockHttpServletRequestBuilder>> calls=List.of(
                ()->as(cashier, post("/api/session/start/"+qr)),
                ()->as(cashier, post("/api/session/open/"+guest.tableId())),
                ()->as(cashier, addToCart(guest, itemId, 1, "A")),
                ()->as(cashier, as(guest, post("/api/orders"))));
            if(suspended){
                ok(as(superAdmin(), json(put("/api/admin/cafes/"+cafe.id()), "{\"status\":\"SUSPENDED\"}")));
                for(Supplier<MockHttpServletRequestBuilder> call:calls){
                    fails(423, "cafe is not accepting orders", call.get());
                }
            }else{
                endSubscription(cafe);
            }
            ok(as(cashier, put("/api/orders/"+openOrder+"/confirm-payment")));
            ok(as(cashier, put("/api/session/end/"+leaving.tableId())));
            if(suspended){
                ok(as(superAdmin(), json(put("/api/admin/cafes/"+cafe.id()), "{\"status\":\"ACTIVE\"}")));
            }
            for(Supplier<MockHttpServletRequestBuilder> call:calls){
                ok(call.get());
            }
        }
    }
    @Test
    void payment_extends_endsTrial_andIsListed() throws Exception{
        TestCafe cafe=newCafe();
        LocalDate trialEnd=today().plusDays(14);
        mockMvc.perform(payment(cafe, "{\"months\":1,\"amount\":599,\"method\":\"INSTAPAY\",\"note\":\"first\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paidUntil").value(trialEnd.plusMonths(1).toString()))
            .andExpect(jsonPath("$.trial").value(false))
            .andExpect(jsonPath("$.active").value(true));
        endSubscription(cafe);
        mockMvc.perform(payment(cafe, "{\"months\":12,\"amount\":5990.5,\"method\":\"CASH\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paidUntil").value(today().plusMonths(12).toString()))
            .andExpect(jsonPath("$.active").value(true));
        mockMvc.perform(as(superAdmin(), get("/api/admin/cafes/"+cafe.id()+"/payments")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(2)))
            .andExpect(jsonPath("$[0].length()").value(7))
            .andExpect(jsonPath("$[0].id").isNumber())
            .andExpect(jsonPath("$[0].months").value(12))
            .andExpect(jsonPath("$[0].amount").value(5990.5))
            .andExpect(jsonPath("$[0].method").value("CASH"))
            .andExpect(jsonPath("$[0].note").isEmpty())
            .andExpect(jsonPath("$[0].createdAt", endsWith("Z")))
            .andExpect(jsonPath("$[0].paidUntil").value(today().plusMonths(12).toString()))
            .andExpect(jsonPath("$[1].note").value("first"));
        for(String months:List.of("0", "13", "-1", "null")){
            fails(400, "months must be between 1 and 12", payment(cafe, "{\"months\":"+months+",\"amount\":1,\"method\":\"CASH\"}"));
        }
        for(String amount:List.of("-1", "null", "1000001")){
            fails(400, "amount must be between 0 and 1000000", payment(cafe, "{\"months\":1,\"amount\":"+amount+",\"method\":\"CASH\"}"));
        }
        for(String method:List.of("\"BANK\"", "null", "\"cash\"")){
            fails(400, "invalid payment method", payment(cafe, "{\"months\":1,\"amount\":1,\"method\":"+method+"}"));
        }
        fails(404, "cafe not found", as(superAdmin(), json(post("/api/admin/cafes/999999/payments"), "{\"months\":1,\"amount\":1,\"method\":\"CASH\"}")));
        fails(404, "cafe not found", as(superAdmin(), get("/api/admin/cafes/999999/payments")));
    }
    @Test
    void basicPlan_hasNoReportsOrStaff_andFifteenTables() throws Exception{
        TestCafe cafe=newCafe();
        String cashier=newStaff(cafe, "CASHIER");
        ok(as(superAdmin(), json(put("/api/admin/cafes/"+cafe.id()), "{\"plan\":\"BASIC\"}")));
        String day=today().toString();
        fails(403, "upgrade your plan", as(cafe.token(), get("/api/staff")));
        fails(403, "upgrade your plan", as(cafe.token(), json(post("/api/staff"), staffJson("X", unique("x")+"@cafe.test", "ADMIN"))));
        fails(403, "upgrade your plan", as(cafe.token(), get("/api/reports/summary").param("from", day).param("to", day)));
        fails(403, "upgrade your plan", as(cafe.token(), get("/api/reports/orders.csv").param("from", day).param("to", day)));
        // Staff accounts rest until the plan is PRO again. The owner could not manage them on BASIC.
        fails(401, "not signed in", as(cashier, get("/api/orders")));
        for(int number=5;number<=15;number++){
            ok(as(cafe.token(), json(post("/api/tables/addTable"), "{\"number\":"+number+",\"seats\":2}")));
        }
        fails(400, "table limit reached for your plan", as(cafe.token(), json(post("/api/tables/addTable"), "{\"number\":16,\"seats\":2}")));
        ok(as(superAdmin(), json(put("/api/admin/cafes/"+cafe.id()), "{\"plan\":\"PRO\"}")));
        ok(as(cafe.token(), json(post("/api/tables/addTable"), "{\"number\":16,\"seats\":2}")));
        ok(as(cashier, get("/api/orders")));
    }
    @Test
    void staffOfBasicCafe_isToldWhy() throws Exception{
        TestCafe cafe=newCafe();
        String email=unique("resting")+"@cafe.test";
        ok(as(cafe.token(), json(post("/api/staff"), staffJson("X", email, "BARISTA"))));
        changeCafe(cafe.id(), c->c.setPlan("BASIC"));
        fails(403, "upgrade your plan", json(post("/api/auth/login"), "{\"email\":\""+email+"\",\"password\":\""+PASSWORD+"\"}"));
        fails(401, "Invalid email or password", json(post("/api/auth/login"), "{\"email\":\""+email+"\",\"password\":\"wrong-password\"}"));
    }
    @Test
    void platformNumbers() throws Exception{
        String admin=superAdmin();
        String before=ok(as(admin, get("/api/admin/overview")));
        TestCafe trial=newCafe();
        TestCafe paying=newCafe();
        TestCafe basic=newCafe();
        TestCafe expired=newCafe();
        TestCafe suspended=newCafe();
        ok(payment(paying, "{\"months\":1,\"amount\":599,\"method\":\"CARD\"}"));
        ok(as(admin, json(put("/api/admin/cafes/"+basic.id()), "{\"plan\":\"BASIC\"}")));
        ok(payment(basic, "{\"months\":1,\"amount\":299,\"method\":\"CASH\"}"));
        endSubscription(expired);
        ok(as(admin, json(put("/api/admin/cafes/"+suspended.id()), "{\"status\":\"SUSPENDED\"}")));
        String after=ok(as(admin, get("/api/admin/overview")));
        for(Object[] change:new Object[][]{{"cafes", 5}, {"paying", 2}, {"trials", 1}, {"expired", 1}, {"suspended", 1}, {"mrr", 898}, {"revenueThisMonth", 898}, {"signupsThisMonth", 5}}){
            double difference=JsonPath.<Number>read(after, "$."+change[0]).doubleValue()-JsonPath.<Number>read(before, "$."+change[0]).doubleValue();
            assertEquals(((Integer)change[1]).doubleValue(), difference, 0.001, change[0].toString());
        }
        Guest guest=sitAt(trial, 1);
        Integer itemId=addItem(trial, "Tea", 10);
        order(guest, itemId, 1, "A");
        order(guest, itemId, 1, "A");
        mockMvc.perform(as(admin, get("/api/admin/cafes").param("query", trial.email().toUpperCase())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].id").value(trial.id()))
            .andExpect(jsonPath("$[0].ownerName").value("Owner"))
            .andExpect(jsonPath("$[0].ownerEmail").value(trial.email()))
            .andExpect(jsonPath("$[0].phone").value("01000000000"))
            .andExpect(jsonPath("$[0].tables").value(4))
            .andExpect(jsonPath("$[0].ordersLast30").value(2))
            .andExpect(jsonPath("$[0].lastOrderAt", endsWith("Z")))
            .andExpect(jsonPath("$[0].createdAt", endsWith("Z")))
            .andExpect(jsonPath("$[0].daysLeft").value(14));
        mockMvc.perform(as(admin, get("/api/admin/cafes"))).andExpect(jsonPath("$[*].id", hasItems(1, trial.id(), paying.id(), suspended.id())));
        mockMvc.perform(as(admin, get("/api/admin/cafes").param("query", "no such cafe"))).andExpect(jsonPath("$", hasSize(0)));
        fails(400, "invalid status", as(admin, json(put("/api/admin/cafes/"+trial.id()), "{\"status\":\"GONE\"}")));
        fails(400, "invalid plan", as(admin, json(put("/api/admin/cafes/"+trial.id()), "{\"plan\":\"FREE\"}")));
        fails(404, "cafe not found", as(admin, json(put("/api/admin/cafes/999999"), "{\"plan\":\"PRO\"}")));
    }
}
