package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.time.LocalDate;
import java.util.List;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import com.jayway.jsonpath.JsonPath;
import com.smartcafe.smartcafe.model.CartItem;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.Order;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CartItemRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
import com.smartcafe.smartcafe.repository.TableSessionRepository;
public class GuestAccessSecurityIntegrationTest extends IntegrationTest {
    private static final String NOT_YOURS="This table session is not yours";
    @Autowired
    private MenuItemRepository menuItemRepository;
    @Autowired
    private TableSessionRepository tableSessionRepository;
    @Autowired
    private CartItemRepository cartItemRepository;
    @Autowired
    private OrderRepository orderRepository;
    private TestCafe cafe;
    private Integer latte;
    private Guest guest;
    private Guest other;
    private String qrToken;
    @BeforeEach
    void setup() throws Exception{
        cafe=newCafe();
        latte=addItem(cafe, "Latte", 45.5);
        guest=sitAt(cafe, 1);
        other=sitAt(cafe, 2);
        qrToken=qrToken(cafe, 1);
    }
    private MockHttpServletRequestBuilder admin(MockHttpServletRequestBuilder request){
        return as(cafe.token(), request);
    }
    private MockHttpServletRequestBuilder guest(MockHttpServletRequestBuilder request){
        return as(guest, request);
    }
    private MockHttpServletRequestBuilder add(int quantity){
        return json(post("/api/cart/items"), cartJson(latte, quantity, "Ahmed"));
    }
    private void badRequest(MockHttpServletRequestBuilder request,String error) throws Exception{
        fails(400, error, request);
    }
    private Integer createOrder() throws Exception{
        ok(guest(add(2)));
        return read(ok(guest(post("/api/orders"))), "$.id");
    }
    private List<CartItem> cart(){
        return inCafe(cafe.id(), ()->cartItemRepository.findByTableSessionId(guest.sessionId()));
    }
    private long orders(){
        return inCafe(cafe.id(), orderRepository::count);
    }
    private Order order(Integer id){
        return inCafe(cafe.id(), ()->orderRepository.findById(id).orElseThrow());
    }
    private void assertNoSecrets(String json){
        for(String secret:List.of("qrToken", "accessToken", "sessionToken", "cafeId", "password", guest.token(), qrToken)){
            assertFalse(json.contains(secret), json);
        }
    }
    @Test
    void staffEndpoints_rejectGuestsAndLowerRoles_allowAdmin() throws Exception{
        Integer orderId=createOrder();
        List<Supplier<MockHttpServletRequestBuilder>> adminOnly=List.of(
            ()->get("/api/tables/qr-codes"),
            ()->put("/api/orders/"+orderId+"/confirm-payment"),
            ()->put("/api/session/end/"+guest.tableId()));
        List<Supplier<MockHttpServletRequestBuilder>> staff=List.of(
            ()->get("/api/orders"),
            ()->put("/api/orders/"+orderId+"/status").param("status", "PREPARING"));
        String barista=newStaff(cafe, "BARISTA");
        for(List<Supplier<MockHttpServletRequestBuilder>> requests:List.of(staff, adminOnly)){
            for(Supplier<MockHttpServletRequestBuilder> request:requests){
                fails(401, "not signed in", request.get());
                fails(401, "not signed in", guest(request.get()));
            }
        }
        for(Supplier<MockHttpServletRequestBuilder> request:adminOnly){
            fails(403, "not allowed", as(barista, request.get()));
        }
        assertEquals("PENDING", order(orderId).getStatus());
        assertEquals("UNPAID", order(orderId).getPaymentStatus());
        for(List<Supplier<MockHttpServletRequestBuilder>> requests:List.of(staff, adminOnly)){
            for(Supplier<MockHttpServletRequestBuilder> request:requests){
                ok(admin(request.get()));
            }
        }
    }
    @Test
    void qrCodes_returnTokensForAdminOnly() throws Exception{
        mockMvc.perform(admin(get("/api/tables/qr-codes")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value(guest.tableId()))
            .andExpect(jsonPath("$[0].number").value(1))
            .andExpect(jsonPath("$[0].seats").value(4))
            .andExpect(jsonPath("$[0].qrToken", hasLength(36)));
    }
    @Test
    void scannedTable_carriesTheCafeSlug_andNothingElseDoes() throws Exception{
        mockMvc.perform(get("/api/tables/"+qrToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(5))
            .andExpect(jsonPath("$.id").value(guest.tableId()))
            .andExpect(jsonPath("$.number").value(1))
            .andExpect(jsonPath("$.seats").value(4))
            .andExpect(jsonPath("$.status").value("OCCUPIED"))
            .andExpect(jsonPath("$.cafeSlug").value(cafe.slug()));
        assertFalse(ok(guest(get("/api/tables"))).contains("cafeSlug"));
        assertFalse(ok(admin(get("/api/tables/qr-codes"))).contains("cafeSlug"));
    }
    @Test
    void responses_neverLeakSecrets_andSessionTokenComesOnlyFromStart() throws Exception{
        String session=ok(post("/api/session/start/"+qrToken));
        assertEquals(guest.token(), read(session, "$.sessionToken"));
        assertEquals(guest.sessionId(), JsonPath.<Integer>read(session, "$.id"));
        assertFalse(session.contains("accessToken"));
        assertFalse(session.contains("qrToken"));
        assertNoSecrets(ok(guest(add(1))));
        assertNoSecrets(ok(guest(get("/api/tables"))));
        assertNoSecrets(ok(get("/api/tables/"+qrToken)));
        assertNoSecrets(ok(guest(get("/api/cart"))));
        assertNoSecrets(ok(guest(get("/api/cafe"))));
        String created=ok(guest(post("/api/orders")));
        assertNoSecrets(created);
        Integer orderId=read(created, "$.id");
        assertNoSecrets(ok(guest(get("/api/orders/"+orderId))));
        assertNoSecrets(ok(guest(get("/api/session/bill"))));
        assertNoSecrets(ok(guest(post("/api/orders/"+orderId+"/pay").param("method", "CASH"))));
        assertNoSecrets(ok(guest(json(post("/api/service-requests"), "{\"type\":\"WAITER\"}"))));
        assertNoSecrets(ok(guest(get("/api/item/getAllCategories"))));
        assertNoSecrets(ok(guest(get("/api/category/getAllCategories"))));
        assertNoSecrets(ok(guest(json(post("/api/bookings"), bookingJson(guest.tableId(), tomorrow(), "10:00", "11:00", 2)))));
        assertNoSecrets(ok(admin(get("/api/bookings"))));
        assertNoSecrets(ok(admin(get("/api/orders"))));
        assertNoSecrets(ok(admin(get("/api/staff"))));
        assertNoSecrets(ok(admin(get("/api/auth/me"))));
        assertNoSecrets(ok(admin(get("/api/service-requests"))));
        assertNoSecrets(ok(admin(put("/api/session/end/"+guest.tableId()).param("force", "true"))));
    }
    @Test
    void startSession_byTableId_isNotFound() throws Exception{
        fails(404, "Table not found", post("/api/session/start/"+guest.tableId()));
        fails(404, "Table not found", admin(post("/api/session/start/"+guest.tableId())));
    }
    @Test
    void startSession_givesTokenToOldActiveSession() throws Exception{
        inCafe(cafe.id(), ()->{
            TableSession old=tableSessionRepository.findById(guest.sessionId()).orElseThrow();
            old.setAccessToken(null);
            return tableSessionRepository.save(old);
        });
        fails(403, NOT_YOURS, guest(get("/api/cart")));
        String session=ok(post("/api/session/start/"+qrToken));
        assertEquals(guest.sessionId(), JsonPath.<Integer>read(session, "$.id"));
        String fresh=read(session, "$.sessionToken");
        assertNotNull(fresh);
        ok(get("/api/cart").header(SESSION, fresh));
    }
    @Test
    void guestEndpoints_rejectMissingAndForeignToken_andChangeNothing() throws Exception{
        Integer orderId=createOrder();
        Integer itemId=read(ok(guest(add(3))), "$.id");
        long orders=orders();
        List<Supplier<MockHttpServletRequestBuilder>> anySession=List.of(
            ()->get("/api/cart"),
            ()->add(1),
            ()->post("/api/orders"),
            ()->get("/api/session/bill"),
            ()->json(post("/api/service-requests"), "{\"type\":\"BILL\"}"));
        List<Supplier<MockHttpServletRequestBuilder>> ownSession=List.of(
            ()->put("/api/cart/items/"+itemId).param("quantity", "9"),
            ()->delete("/api/cart/items/"+itemId),
            ()->get("/api/orders/"+orderId),
            ()->post("/api/orders/"+orderId+"/pay").param("method", "CASH"));
        for(List<Supplier<MockHttpServletRequestBuilder>> requests:List.of(anySession, ownSession)){
            for(Supplier<MockHttpServletRequestBuilder> request:requests){
                fails(403, NOT_YOURS, request.get());
                fails(403, NOT_YOURS, request.get().header("X-Cafe", cafe.slug()));
                fails(403, NOT_YOURS, request.get().header("X-Cafe", cafe.slug()).header(SESSION, uuid()));
            }
        }
        for(Supplier<MockHttpServletRequestBuilder> request:ownSession){
            fails(403, NOT_YOURS, as(other, request.get()));
        }
        // Another table's token only reaches its own empty cart and bill.
        assertEquals("[]", ok(as(other, get("/api/cart"))));
        assertEquals(List.of(), JsonPath.<List<Object>>read(ok(as(other, get("/api/session/bill"))), "$.orders"));
        fails(400, "cart is empty", as(other, post("/api/orders")));
        List<CartItem> cart=cart();
        assertEquals(1, cart.size());
        assertEquals(itemId, cart.get(0).getId());
        assertEquals(3, cart.get(0).getQuantity());
        assertEquals(orders, orders());
        assertEquals("UNPAID", order(orderId).getPaymentStatus());
        assertNull(order(orderId).getPaymentMethod());
        ok(guest(delete("/api/cart/items/"+itemId)));
        assertTrue(cart().isEmpty());
        fails(404, "cart item not found", guest(delete("/api/cart/items/"+itemId)));
    }
    @Test
    void staffToken_isNotASessionToken() throws Exception{
        ok(guest(add(1)));
        fails(403, NOT_YOURS, admin(get("/api/cart")));
        fails(403, NOT_YOURS, admin(post("/api/orders")));
        fails(403, NOT_YOURS, get("/api/cart").header(SESSION, cafe.token()));
        assertEquals(1, cart().size());
    }
    @Test
    void orderWithoutSession_isStaffOnly() throws Exception{
        Integer orderId=inCafe(cafe.id(), ()->{
            Order order=new Order();
            order.setStatus("PENDING");
            order.setBusinessDate(LocalDate.now());
            return orderRepository.save(order).getId();
        });
        fails(403, NOT_YOURS, guest(get("/api/orders/"+orderId)));
        ok(admin(get("/api/orders/"+orderId)));
        ok(admin(get("/api/orders")));
    }
    @Test
    void endedSessionToken_readsItsOrders_butCanNotOrder() throws Exception{
        Integer orderId=createOrder();
        Integer itemId=read(ok(guest(add(1))), "$.id");
        ok(admin(put("/api/session/end/"+guest.tableId()).param("force", "true")));
        ok(guest(get("/api/orders/"+orderId)));
        ok(guest(get("/api/session/bill")));
        badRequest(guest(add(1)), "session is not active");
        badRequest(guest(put("/api/cart/items/"+itemId).param("quantity", "2")), "session is not active");
        badRequest(guest(delete("/api/cart/items/"+itemId)), "session is not active");
        badRequest(guest(json(post("/api/service-requests"), "{\"type\":\"BILL\"}")), "session is not active");
        assertNotEquals(guest.token(), JsonPath.<String>read(ok(post("/api/session/start/"+qrToken)), "$.sessionToken"));
        badRequest(guest(post("/api/orders")), "session is not active");
        assertEquals(1, orders());
    }
    @Test
    void addCartItem_validatesInput() throws Exception{
        for(int quantity:new int[]{0, -5, 51}){
            badRequest(guest(add(quantity)), "quantity must be between 1 and 50");
        }
        String good=cartJson(latte, 1, "Ahmed");
        badRequest(guest(json(post("/api/cart/items"), good.replace("no sugar", "x".repeat(201)))), "note must be at most 200 characters");
        badRequest(guest(json(post("/api/cart/items"), good.replace("Ahmed", " "))), "name is required");
        badRequest(guest(json(post("/api/cart/items"), good.replace("Ahmed", "x".repeat(41)))), "name must be at most 40 characters");
        badRequest(guest(json(post("/api/cart/items"), good.replace("\"quantity\":1,", ""))), "quantity must be between 1 and 50");
        badRequest(guest(json(post("/api/cart/items"), "not json")), "invalid request");
        badRequest(guest(post("/api/cart/items").contentType("application/json")), "invalid request");
        fails(404, "menu item not found", guest(json(post("/api/cart/items"), good.replace(":"+latte+",", ":null,"))));
        assertTrue(cart().isEmpty());
        ok(guest(add(50)));
        Integer itemId=read(ok(guest(json(post("/api/cart/items"), good.replace("no sugar", "x".repeat(200)).replace("Ahmed", "x".repeat(40))))), "$.id");
        for(String quantity:List.of("0", "-5", "51")){
            badRequest(guest(put("/api/cart/items/"+itemId).param("quantity", quantity)), "quantity must be between 1 and 50");
        }
        badRequest(guest(put("/api/cart/items/"+itemId).param("quantity", "many")), "invalid request");
        badRequest(guest(put("/api/cart/items/"+itemId)), "invalid request");
        mockMvc.perform(guest(put("/api/cart/items/"+itemId).param("quantity", "7"))).andExpect(status().isOk()).andExpect(jsonPath("$.quantity").value(7));
        assertEquals(7, cart().get(1).getQuantity());
    }
    @Test
    void controlCharactersInText_areCleaned() throws Exception{
        String body=cartJson(latte, 1, "Ahmed").replace("no sugar", "less\\u0000 ice\\n").replace("Ahmed", "\\u0000Ali");
        mockMvc.perform(guest(json(post("/api/cart/items"), body)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.note").value("less  ice"))
            .andExpect(jsonPath("$.addedBy").value("Ali"));
    }
    @Test
    void soldOutItem_isRejectedAtAddAndAtCreate() throws Exception{
        ok(guest(add(1)));
        inCafe(cafe.id(), ()->{
            MenuItem item=menuItemRepository.findById(latte).orElseThrow();
            item.setAvailable(false);
            return menuItemRepository.save(item);
        });
        long orders=orders();
        badRequest(guest(add(1)), "Latte is sold out");
        badRequest(guest(post("/api/orders")), "Latte is sold out, please remove it from the cart");
        mockMvc.perform(guest(get("/api/cart"))).andExpect(jsonPath("$[0].menuItem.available").value(false));
        assertEquals(1, cart().size());
        assertEquals(orders, orders());
    }
    @Test
    void createOrder_rejectsOldCartItemWithBadQuantity() throws Exception{
        ok(guest(add(1)));
        CartItem item=cart().get(0);
        item.setQuantity(-5);
        inCafe(cafe.id(), ()->cartItemRepository.save(item));
        long orders=orders();
        badRequest(guest(post("/api/orders")), "Latte has an invalid quantity, please remove it from the cart");
        assertEquals(orders, orders());
    }
    @Test
    void order_keepsNoteAndTotalWithService() throws Exception{
        Integer orderId=createOrder();
        // 2 x 45.5 = 91, and 12% of it is 10.92.
        mockMvc.perform(guest(get("/api/orders/"+orderId)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.subtotal").value(91.0))
            .andExpect(jsonPath("$.serviceAmount").value(10.92))
            .andExpect(jsonPath("$.total").value(101.92))
            .andExpect(jsonPath("$.items", hasSize(1)))
            .andExpect(jsonPath("$.items[0].note").value("no sugar"));
    }
    @Test
    void guestPay_onlyRequests_andStaffConfirms() throws Exception{
        Integer orderId=createOrder();
        String pay="/api/orders/"+orderId+"/pay";
        String confirm="/api/orders/"+orderId+"/confirm-payment";
        badRequest(guest(post(pay).param("method", "InstaPay")), "invalid payment method");
        badRequest(guest(post(pay)), "invalid request");
        mockMvc.perform(guest(post(pay).param("method", "INSTAPAY")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("REQUESTED"))
            .andExpect(jsonPath("$.paymentMethod").value("INSTAPAY"));
        badRequest(admin(put(confirm).param("method", "InstaPay")), "invalid payment method");
        assertEquals("REQUESTED", order(orderId).getPaymentStatus());
        mockMvc.perform(as(newStaff(cafe, "CASHIER"), put(confirm)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("PAID"))
            .andExpect(jsonPath("$.paymentMethod").value("INSTAPAY"))
            .andExpect(jsonPath("$.paidBy").value("CASHIER name"));
        mockMvc.perform(admin(put(confirm).param("method", "CASH")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("PAID"))
            .andExpect(jsonPath("$.paymentMethod").value("INSTAPAY"))
            .andExpect(jsonPath("$.paidBy").value("CASHIER name"));
        badRequest(guest(post(pay).param("method", "CASH")), "order already paid");
        mockMvc.perform(admin(put("/api/orders/"+createOrder()+"/confirm-payment")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentMethod").value("CASH"));
        mockMvc.perform(admin(put("/api/orders/"+createOrder()+"/confirm-payment").param("method", "WALLET")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentMethod").value("WALLET"));
    }
    @Test
    void cancelRules() throws Exception{
        String cancelled="/api/orders/"+createOrder();
        mockMvc.perform(admin(put(cancelled+"/status").param("status", "CANCELLED").param("reason", "guest left")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CANCELLED"))
            .andExpect(jsonPath("$.cancelReason").value("guest left"))
            .andExpect(jsonPath("$.cancelledBy").value("Owner"));
        badRequest(admin(put(cancelled+"/status").param("status", "PREPARING")), "order is cancelled");
        badRequest(admin(put(cancelled+"/confirm-payment")), "order is cancelled");
        badRequest(guest(post(cancelled+"/pay").param("method", "CASH")), "order is cancelled");
        String paid="/api/orders/"+createOrder();
        ok(admin(put(paid+"/confirm-payment")));
        badRequest(admin(put(paid+"/status").param("status", "CANCELLED")), "paid order can not be cancelled");
        ok(admin(put(paid+"/status").param("status", "DELIVERED")));
        String delivered="/api/orders/"+createOrder();
        ok(admin(put(delivered+"/status").param("status", "DELIVERED")));
        badRequest(admin(put(delivered+"/status").param("status", "CANCELLED")), "delivered order can not be cancelled");
        String open="/api/orders/"+createOrder();
        badRequest(admin(put(open+"/status").param("status", "BURNED")), "invalid status");
        badRequest(admin(put(open+"/status").param("status", "CANCELLED").param("reason", "x".repeat(201))), "reason must be at most 200 characters");
        String barista=newStaff(cafe, "BARISTA");
        fails(403, "not allowed", as(barista, put(open+"/status").param("status", "CANCELLED")));
        ok(as(barista, put(open+"/status").param("status", "READY")));
        mockMvc.perform(as(newStaff(cafe, "CASHIER"), put(open+"/status").param("status", "CANCELLED")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.cancelledBy").value("CASHIER name"))
            .andExpect(jsonPath("$.cancelReason").isEmpty());
    }
}
