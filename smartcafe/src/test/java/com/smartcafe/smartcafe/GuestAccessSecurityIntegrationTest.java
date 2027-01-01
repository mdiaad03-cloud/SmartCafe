package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.util.List;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import com.jayway.jsonpath.JsonPath;
import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.model.CartItem;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.Order;
import com.smartcafe.smartcafe.model.Role;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.CartItemRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
import com.smartcafe.smartcafe.repository.TableSessionRepository;
import com.smartcafe.smartcafe.service.JwtService;
import jakarta.servlet.Filter;
@SpringBootTest
@TestPropertySource(properties={
    "spring.datasource.url=jdbc:h2:mem:guestaccesstestdb;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop"
})
public class GuestAccessSecurityIntegrationTest {
    private static final String TOKEN_HEADER="X-Session-Token";
    @Autowired
    private WebApplicationContext webApplicationContext;
    @Autowired
    private Filter springSecurityFilterChain;
    @Autowired
    private JwtService jwtService;
    @Autowired
    private CafeTableRepository cafeTableRepository;
    @Autowired
    private MenuItemRepository menuItemRepository;
    @Autowired
    private TableSessionRepository tableSessionRepository;
    @Autowired
    private CartItemRepository cartItemRepository;
    @Autowired
    private OrderRepository orderRepository;
    private MockMvc mockMvc;
    private String adminJwt;
    private CafeTable table;
    private MenuItem latte;
    private Integer sessionId;
    private String token;
    private String otherToken;
    @BeforeEach
    void setup() throws Exception{
        mockMvc=MockMvcBuilders.webAppContextSetup(webApplicationContext).addFilters(springSecurityFilterChain).build();
        adminJwt=jwt(Role.ADMIN);
        table=saveTable();
        latte=new MenuItem();
        latte.setName("Latte");
        latte.setPrice(45.5);
        latte.setAvailable(true);
        latte=menuItemRepository.save(latte);
        String session=start(table);
        sessionId=JsonPath.read(session, "$.id");
        token=JsonPath.read(session, "$.sessionToken");
        otherToken=JsonPath.read(start(saveTable()), "$.sessionToken");
    }
    private CafeTable saveTable(){
        CafeTable cafeTable=new CafeTable();
        cafeTable.setNumber(7);
        cafeTable.setSeats(4);
        cafeTable.setStatus("AVAILABLE");
        return cafeTableRepository.save(cafeTable);
    }
    private String jwt(Role role){
        AppUsers user=new AppUsers();
        user.setEmail("staff@smartcafe.test");
        user.setRole(role);
        return "Bearer "+jwtService.generateToken(user);
    }
    private String start(CafeTable cafeTable) throws Exception{
        return ok(post("/api/session/start/"+cafeTable.getQrToken()));
    }
    private String ok(MockHttpServletRequestBuilder request) throws Exception{
        return mockMvc.perform(request).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }
    private MockHttpServletRequestBuilder admin(MockHttpServletRequestBuilder request){
        return request.header("Authorization", adminJwt);
    }
    private MockHttpServletRequestBuilder guest(MockHttpServletRequestBuilder request){
        return request.header(TOKEN_HEADER, token);
    }
    private MockHttpServletRequestBuilder add(String quantity){
        return post("/api/cart/add/"+sessionId+"/"+latte.getId()).param("quantity", quantity).param("note", "no sugar").param("addedBy", "Ahmed");
    }
    private void badRequest(MockHttpServletRequestBuilder request,String error) throws Exception{
        mockMvc.perform(request).andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value(error));
    }
    private Integer createOrder() throws Exception{
        ok(guest(add("2")));
        return JsonPath.read(ok(guest(post("/api/orders/create/"+table.getId()))), "$.id");
    }
    private void assertNoSecrets(String json){
        assertFalse(json.contains("qrToken"), json);
        assertFalse(json.contains("accessToken"), json);
        assertFalse(json.contains(token), json);
        assertFalse(json.contains(table.getQrToken()), json);
    }
    @Test
    void adminEndpoints_rejectAnonymousAndNonAdmin_allowAdmin() throws Exception{
        Integer orderId=createOrder();
        List<Supplier<MockHttpServletRequestBuilder>> requests=List.of(
            ()->get("/api/orders"),
            ()->get("/api/tables/qr-codes"),
            ()->get("/api/session/active/"+table.getId()),
            ()->put("/api/orders/"+orderId+"/status").param("status", "PREPARING"),
            ()->put("/api/orders/"+orderId+"/confirm-payment"),
            ()->put("/api/session/end/"+table.getId()));
        String userJwt=jwt(Role.USER);
        for(Supplier<MockHttpServletRequestBuilder> request:requests){
            mockMvc.perform(request.get()).andExpect(status().isUnauthorized());
            mockMvc.perform(guest(request.get())).andExpect(status().isUnauthorized());
            mockMvc.perform(request.get().header("Authorization", userJwt)).andExpect(status().isForbidden());
        }
        Order untouched=orderRepository.findById(orderId).orElseThrow();
        assertEquals("PENDING", untouched.getStatus());
        assertEquals("UNPAID", untouched.getPaymentStatus());
        for(Supplier<MockHttpServletRequestBuilder> request:requests){
            mockMvc.perform(admin(request.get())).andExpect(status().isOk());
        }
    }
    @Test
    void qrCodes_returnTokensForAdminOnly() throws Exception{
        mockMvc.perform(admin(get("/api/tables/qr-codes")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.id=="+table.getId()+")].qrToken").value(table.getQrToken()))
            .andExpect(jsonPath("$[0].number").value(7))
            .andExpect(jsonPath("$[0].seats").value(4));
    }
    @Test
    void responses_neverLeakSecrets_andSessionTokenComesOnlyFromStart() throws Exception{
        String session=start(table);
        assertEquals(token, JsonPath.read(session, "$.sessionToken"));
        assertEquals(sessionId, JsonPath.<Integer>read(session, "$.id"));
        assertFalse(session.contains("accessToken"));
        assertFalse(session.contains("qrToken"));
        String added=ok(guest(add("1")));
        assertNoSecrets(added);
        assertNull(JsonPath.read(added, "$.tableSession.sessionToken"));
        assertNoSecrets(ok(get("/api/tables")));
        assertNoSecrets(ok(get("/api/tables/"+table.getQrToken())));
        assertNoSecrets(ok(guest(get("/api/cart/"+sessionId))));
        String created=ok(guest(post("/api/orders/create/"+table.getId())));
        assertNoSecrets(created);
        assertNull(JsonPath.read(created, "$.tableSession.sessionToken"));
        Integer orderId=JsonPath.read(created, "$.id");
        assertNoSecrets(ok(guest(get("/api/orders/"+orderId))));
        assertNoSecrets(ok(guest(get("/api/orders/"+orderId+"/items"))));
        assertNoSecrets(ok(guest(post("/api/orders/"+orderId+"/pay").param("method", "CASH"))));
        assertNoSecrets(ok(admin(get("/api/orders"))));
        String active=ok(admin(get("/api/session/active/"+table.getId())));
        assertNoSecrets(active);
        assertNull(JsonPath.read(active, "$.sessionToken"));
        String ended=ok(admin(put("/api/session/end/"+table.getId())));
        assertNoSecrets(ended);
        assertNull(JsonPath.read(ended, "$.sessionToken"));
    }
    @Test
    void startSession_byTableId_isNotFound() throws Exception{
        mockMvc.perform(post("/api/session/start/"+table.getId()))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.error").value("Table not found"));
    }
    @Test
    void startSession_givesTokenToOldActiveSession() throws Exception{
        TableSession old=tableSessionRepository.findById(sessionId).orElseThrow();
        old.setAccessToken(null);
        tableSessionRepository.save(old);
        mockMvc.perform(guest(get("/api/cart/"+sessionId))).andExpect(status().isForbidden());
        String session=start(table);
        assertEquals(sessionId, JsonPath.<Integer>read(session, "$.id"));
        String fresh=JsonPath.read(session, "$.sessionToken");
        assertNotNull(fresh);
        mockMvc.perform(get("/api/cart/"+sessionId).header(TOKEN_HEADER, fresh)).andExpect(status().isOk());
    }
    @Test
    void guestEndpoints_rejectMissingAndForeignToken_andChangeNothing() throws Exception{
        Integer orderId=createOrder();
        Integer itemId=JsonPath.read(ok(guest(add("3"))), "$.id");
        long orders=orderRepository.count();
        List<Supplier<MockHttpServletRequestBuilder>> requests=List.of(
            ()->get("/api/cart/"+sessionId),
            ()->add("1"),
            ()->delete("/api/cart/remove/"+itemId),
            ()->post("/api/orders/create/"+table.getId()),
            ()->get("/api/orders/"+orderId),
            ()->get("/api/orders/"+orderId+"/items"),
            ()->post("/api/orders/"+orderId+"/pay").param("method", "CASH"));
        for(Supplier<MockHttpServletRequestBuilder> request:requests){
            mockMvc.perform(request.get())
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("This table session is not yours"));
            mockMvc.perform(request.get().header(TOKEN_HEADER, otherToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("This table session is not yours"));
        }
        List<CartItem> cart=cartItemRepository.findByTableSessionId(sessionId);
        assertEquals(1, cart.size());
        assertEquals(itemId, cart.get(0).getId());
        assertEquals(3, cart.get(0).getQuantity());
        assertEquals(orders, orderRepository.count());
        Order order=orderRepository.findById(orderId).orElseThrow();
        assertEquals("UNPAID", order.getPaymentStatus());
        assertNull(order.getPaymentMethod());
        ok(guest(delete("/api/cart/remove/"+itemId)));
        assertTrue(cartItemRepository.findByTableSessionId(sessionId).isEmpty());
        mockMvc.perform(guest(delete("/api/cart/remove/"+itemId)))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.error").value("cart item not found"));
    }
    @Test
    void orderWithoutSession_isAdminOnly() throws Exception{
        Order order=new Order();
        order.setStatus("PENDING");
        order=orderRepository.save(order);
        mockMvc.perform(guest(get("/api/orders/"+order.getId()))).andExpect(status().isForbidden());
        ok(admin(get("/api/orders/"+order.getId())));
    }
    @Test
    void endedSessionToken_readsItsOrders_butCanNotOrder() throws Exception{
        Integer orderId=createOrder();
        ok(admin(put("/api/session/end/"+table.getId())));
        ok(guest(get("/api/orders/"+orderId)));
        ok(guest(get("/api/orders/"+orderId+"/items")));
        badRequest(guest(add("1")), "session is not active");
        assertNotEquals(token, JsonPath.<String>read(start(table), "$.sessionToken"));
        mockMvc.perform(guest(post("/api/orders/create/"+table.getId()))).andExpect(status().isForbidden());
    }
    @Test
    void addCartItem_validatesInput() throws Exception{
        for(String quantity:List.of("0", "-5", "51")){
            badRequest(guest(add(quantity)), "quantity must be between 1 and 50");
        }
        String path="/api/cart/add/"+sessionId+"/"+latte.getId();
        badRequest(guest(post(path).param("quantity", "1").param("addedBy", "Ahmed").param("note", "x".repeat(201))), "note must be at most 200 characters");
        badRequest(guest(post(path).param("quantity", "1").param("addedBy", " ")), "name is required");
        badRequest(guest(post(path).param("quantity", "1").param("addedBy", "x".repeat(41))), "name must be at most 40 characters");
        assertTrue(cartItemRepository.findByTableSessionId(sessionId).isEmpty());
        ok(guest(add("50")));
        ok(guest(post(path).param("quantity", "1").param("addedBy", "x".repeat(40)).param("note", "x".repeat(200))));
    }
    @Test
    void soldOutItem_isRejectedAtAddAndAtCreate() throws Exception{
        ok(guest(add("1")));
        latte.setAvailable(false);
        latte=menuItemRepository.save(latte);
        long orders=orderRepository.count();
        badRequest(guest(add("1")), "Latte is sold out");
        badRequest(guest(post("/api/orders/create/"+table.getId())), "Latte is sold out, please remove it from the cart");
        assertEquals(1, cartItemRepository.findByTableSessionId(sessionId).size());
        assertEquals(orders, orderRepository.count());
    }
    @Test
    void createOrder_rejectsOldCartItemWithBadQuantity() throws Exception{
        ok(guest(add("1")));
        CartItem item=cartItemRepository.findByTableSessionId(sessionId).get(0);
        item.setQuantity(-5);
        cartItemRepository.save(item);
        long orders=orderRepository.count();
        badRequest(guest(post("/api/orders/create/"+table.getId())), "Latte has an invalid quantity, please remove it from the cart");
        assertEquals(orders, orderRepository.count());
    }
    @Test
    void order_keepsNoteAndTotalWithService() throws Exception{
        Integer orderId=createOrder();
        mockMvc.perform(guest(get("/api/orders/"+orderId)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.total").value(102.0));
        mockMvc.perform(guest(get("/api/orders/"+orderId+"/items")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].note").value("no sugar"));
    }
    @Test
    void guestPay_onlyRequests_andAdminConfirms() throws Exception{
        Integer orderId=createOrder();
        String pay="/api/orders/"+orderId+"/pay";
        String confirm="/api/orders/"+orderId+"/confirm-payment";
        badRequest(guest(post(pay).param("method", "InstaPay")), "invalid payment method");
        mockMvc.perform(guest(post(pay).param("method", "CARD")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("REQUESTED"))
            .andExpect(jsonPath("$.paymentMethod").value("CARD"));
        badRequest(admin(put(confirm).param("method", "InstaPay")), "invalid payment method");
        assertEquals("REQUESTED", orderRepository.findById(orderId).orElseThrow().getPaymentStatus());
        mockMvc.perform(admin(put(confirm)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("PAID"))
            .andExpect(jsonPath("$.paymentMethod").value("CARD"));
        mockMvc.perform(admin(put(confirm).param("method", "CASH")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("PAID"))
            .andExpect(jsonPath("$.paymentMethod").value("CARD"));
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
        mockMvc.perform(admin(put(cancelled+"/status").param("status", "CANCELLED")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CANCELLED"));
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
    }
}
