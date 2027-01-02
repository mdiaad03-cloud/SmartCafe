package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import com.jayway.jsonpath.JsonPath;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.model.Category;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.Order;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.CategoryRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
import com.smartcafe.smartcafe.repository.ServiceRequestRepository;
import com.smartcafe.smartcafe.service.CafeClock;
import com.smartcafe.smartcafe.tenant.TenantContext;
// Two full cafes. Everything cafe A has is tried on the ids, tokens and slug of cafe B.
public class TenantIsolationTest extends IntegrationTest {
    private static final List<String> TABLES=List.of("category","menu_item","cafe_table","table_session","cart_item","orders","order_item","booking","service_request","menu_image","app_users");
    private record FullCafe(TestCafe cafe,Integer categoryId,Integer itemId,String choiceId,String image,Guest guest,Integer orderId,Integer cartItemId,Integer requestId,Integer bookingId,String cancelToken,Integer staffId,String cashier){}
    @Autowired
    private JdbcTemplate jdbcTemplate;
    @Autowired
    private CategoryRepository categoryRepository;
    @Autowired
    private MenuItemRepository menuItemRepository;
    @Autowired
    private CafeTableRepository cafeTableRepository;
    @Autowired
    private OrderRepository orderRepository;
    @Autowired
    private ServiceRequestRepository serviceRequestRepository;
    @Value("${local.server.port}")
    private int port;
    private FullCafe a;
    private FullCafe b;
    private Map<String,Object> before;
    @BeforeEach
    void setup() throws Exception{
        a=fullCafe("A");
        b=fullCafe("B");
        before=rowsOfB();
    }
    private FullCafe fullCafe(String mark) throws Exception{
        TestCafe cafe=newCafe();
        String cashier=newStaff(cafe, "CASHIER");
        Integer staffId=JsonPath.<List<Integer>>read(ok(as(cafe.token(), get("/api/staff"))), "$[?(@.role=='CASHIER')].id").get(0);
        String image=read(ok(as(cafe.token(), multipart("/api/item/uploadImage").file(new MockMultipartFile("file", new byte[]{(byte)0x89,'P','N','G','\r','\n',0x1A,'\n'})))), "$.url");
        Integer categoryId=addCategory(cafe);
        String item=ok(as(cafe.token(), json(post("/api/item/addnewItem"), itemJson("Item "+mark, 10, categoryId, "[{\"name\":\"Size\",\"choices\":[{\"name\":\"Big\",\"price\":5}]}]").replace("\"image\":null", "\"image\":\""+image+"\""))));
        Integer itemId=read(item, "$.id");
        Guest guest=sitAt(cafe, 1);
        Integer orderId=read(order(guest, itemId, 1, "Guest "+mark), "$.id");
        Integer cartItemId=read(ok(addToCart(guest, itemId, 2, "Guest "+mark)), "$.id");
        Integer requestId=read(ok(as(guest, json(post("/api/service-requests"), "{\"type\":\"WAITER\"}"))), "$.id");
        String booking=ok(json(post("/api/bookings"), bookingJson(guest.tableId(), tomorrow(), "18:00", "20:00", 2).replace("Sara", "Booker "+mark)).header("X-Cafe", cafe.slug()));
        return new FullCafe(cafe, categoryId, itemId, read(item, "$.options[0].choices[0].id"), image, guest, orderId, cartItemId, requestId, read(booking, "$.id"), read(booking, "$.cancelToken"), staffId, cashier);
    }
    private Map<String,Object> rowsOfB(){
        Map<String,Object> rows=new LinkedHashMap<>();
        for(String table:TABLES){
            List<String> texts=new ArrayList<>();
            jdbcTemplate.query("select * from "+table+" where cafe_id=? order by id", rs->{
                StringBuilder row=new StringBuilder();
                for(int i=1;i<=rs.getMetaData().getColumnCount();i++){
                    row.append(rs.getMetaData().getColumnName(i)).append('=').append(rs.getString(i)).append(';');
                }
                texts.add(row.toString());
            }, b.cafe().id());
            assertFalse(texts.isEmpty(), table);
            rows.put(table, texts);
        }
        rows.put("cafe", jdbcTemplate.queryForMap("select * from cafe where id=?", b.cafe().id()).toString());
        return rows;
    }
    private void unchanged(){
        assertEquals(before, rowsOfB());
    }
    private MockHttpServletRequestBuilder admin(MockHttpServletRequestBuilder request){
        return as(a.cafe().token(), request);
    }
    private MockHttpServletRequestBuilder guest(MockHttpServletRequestBuilder request){
        return as(a.guest(), request);
    }
    private String itemBody(Integer categoryId,String image){
        return itemJson("Hacked", 1, categoryId, null).replace("\"image\":null", "\"image\":\""+image+"\"");
    }
    private void assertOnlyA(String json){
        assertFalse(json.contains(" B\""), json);
        assertFalse(json.contains(b.cafe().slug()+"\""), json);
        assertFalse(json.contains(b.cafe().email()), json);
        assertFalse(json.contains(b.guest().token()), json);
    }
    @Test
    void staff_canNotReachAnotherCafe_byId() throws Exception{
        // The cafe headers of B must not help a signed-in staff member of A.
        for(boolean withHeaders:new boolean[]{false, true}){
            Map<Supplier<MockHttpServletRequestBuilder>,String> requests=new LinkedHashMap<>();
            requests.put(()->json(put("/api/category/updateCategory/"+b.categoryId()), "{\"name\":\"Hacked\"}"), "category not found");
            requests.put(()->delete("/api/category/deleteCategory/"+b.categoryId()), "category not found");
            requests.put(()->json(post("/api/item/addnewItem"), itemBody(b.categoryId(), "a.png")), "category not found");
            requests.put(()->json(put("/api/item/updateItem/"+a.itemId()), itemBody(b.categoryId(), "a.png")), "category not found");
            requests.put(()->json(put("/api/item/updateItem/"+b.itemId()), itemBody(a.categoryId(), "a.png")), "menu item not found");
            requests.put(()->put("/api/item/updateAvailability/"+b.itemId()).param("available", "false"), "menu item not found");
            requests.put(()->delete("/api/item/deleteItem/"+b.itemId()), "menu item not found");
            requests.put(()->json(put("/api/tables/"+b.guest().tableId()), "{\"number\":9,\"seats\":1}"), "Table not found");
            requests.put(()->delete("/api/tables/"+b.guest().tableId()), "Table not found");
            requests.put(()->post("/api/tables/"+b.guest().tableId()+"/rotate-qr"), "Table not found");
            requests.put(()->put("/api/session/end/"+b.guest().tableId()).param("force", "true"), "Table not found");
            requests.put(()->get("/api/orders/"+b.orderId()), "order not found");
            requests.put(()->put("/api/orders/"+b.orderId()+"/status").param("status", "CANCELLED"), "order not found");
            requests.put(()->put("/api/orders/"+b.orderId()+"/confirm-payment"), "order not found");
            requests.put(()->put("/api/service-requests/"+b.requestId()+"/done"), "service request not found");
            requests.put(()->put("/api/bookings/"+b.bookingId()+"/cancel"), "Booking not found");
            requests.put(()->put("/api/bookings/"+b.bookingId()+"/status").param("status", "CANCELLED").param("cancelToken", b.cancelToken()), "Booking not found");
            requests.put(()->json(post("/api/bookings"), bookingJson(b.guest().tableId(), tomorrow(), "10:00", "11:00", 2)), "Table not found");
            requests.put(()->json(put("/api/staff/"+b.staffId()), "{\"name\":\"Hacked\",\"role\":\"ADMIN\",\"active\":false,\"password\":\"hacked-password\"}"), "user not found");
            requests.put(()->post("/api/session/start/"+uuid()), "Table not found");
            for(Map.Entry<Supplier<MockHttpServletRequestBuilder>,String> request:requests.entrySet()){
                MockHttpServletRequestBuilder builder=admin(request.getKey().get());
                if(withHeaders){
                    builder.header("X-Cafe", b.cafe().slug()).header(SESSION, b.guest().token());
                }
                fails(404, request.getValue(), builder);
            }
        }
        unchanged();
    }
    @Test
    void images_ofAnotherCafe_canNotBeUsedOrDeleted() throws Exception{
        fails(400, "invalid image", admin(json(put("/api/item/updateItem/"+a.itemId()), itemBody(a.categoryId(), b.image()))));
        fails(400, "invalid image", admin(json(post("/api/item/addnewItem"), itemBody(a.categoryId(), b.image()))));
        fails(400, "invalid image", admin(json(put("/api/cafe/settings"), "{\"name\":\"A\",\"serviceRate\":0.1,\"logo\":\""+b.image()+"\"}")));
        // Even when such a link is already in A's data, replacing it must not delete B's photo.
        inCafe(a.cafe().id(), ()->{
            MenuItem item=menuItemRepository.findById(a.itemId()).orElseThrow();
            item.setImage(b.image());
            return menuItemRepository.save(item);
        });
        ok(admin(json(put("/api/item/updateItem/"+a.itemId()), itemBody(a.categoryId(), "a.png"))));
        changeCafe(a.cafe().id(), c->c.setLogo(b.image()));
        ok(admin(json(put("/api/cafe/settings"), "{\"name\":\"A\",\"serviceRate\":0.1,\"logo\":null}")));
        mockMvc.perform(get(b.image())).andExpect(status().isOk());
        unchanged();
    }
    @Test
    void staffLists_holdOnlyTheirOwnCafe() throws Exception{
        String today=LocalDate.now(CafeClock.ZONE).toString();
        String yesterday=LocalDate.now(CafeClock.ZONE).minusDays(1).toString();
        for(Supplier<MockHttpServletRequestBuilder> request:List.<Supplier<MockHttpServletRequestBuilder>>of(
            ()->get("/api/orders"), ()->get("/api/bookings"), ()->get("/api/service-requests"), ()->get("/api/staff"), ()->get("/api/tables"), ()->get("/api/tables/qr-codes"), ()->get("/api/cafe"), ()->get("/api/cafe/settings"), ()->get("/api/auth/me"),
            ()->get("/api/category/getAllCategories"), ()->get("/api/item/getAllCategories"),
            ()->get("/api/reports/summary").param("from", yesterday).param("to", today), ()->get("/api/reports/orders.csv").param("from", yesterday).param("to", today))){
            String json=ok(admin(request.get()).header("X-Cafe", b.cafe().slug()).header(SESSION, b.guest().token()));
            assertOnlyA(json);
            assertFalse(json.contains("Item B"), json);
        }
        mockMvc.perform(admin(get("/api/orders"))).andExpect(jsonPath("$[*].id", contains(a.orderId())));
        mockMvc.perform(admin(get("/api/bookings"))).andExpect(jsonPath("$[*].customerName", contains("Booker A")));
        mockMvc.perform(admin(get("/api/service-requests"))).andExpect(jsonPath("$[*].id", contains(a.requestId())));
        mockMvc.perform(admin(get("/api/staff"))).andExpect(jsonPath("$", hasSize(2)));
        mockMvc.perform(admin(get("/api/tables"))).andExpect(jsonPath("$", hasSize(4)));
        mockMvc.perform(admin(get("/api/item/category/"+b.categoryId()))).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(admin(get("/api/reports/summary").param("from", yesterday).param("to", today))).andExpect(jsonPath("$.ordersCount").value(1)).andExpect(jsonPath("$.topItems", hasSize(1)));
        fails(403, "not allowed", admin(get("/api/admin/cafes")));
    }
    @Test
    void guest_canNotReachAnotherCafe() throws Exception{
        fails(404, "menu item not found", addToCart(a.guest(), b.itemId(), 1, "X"));
        fails(400, "invalid option", addToCart(a.guest(), a.itemId(), 1, "X", b.choiceId()));
        fails(404, "cart item not found", guest(put("/api/cart/items/"+b.cartItemId()).param("quantity", "9")));
        fails(404, "cart item not found", guest(delete("/api/cart/items/"+b.cartItemId())));
        fails(404, "order not found", guest(get("/api/orders/"+b.orderId())));
        fails(404, "order not found", guest(post("/api/orders/"+b.orderId()+"/pay").param("method", "CASH")));
        fails(404, "Table not found", guest(json(post("/api/bookings"), bookingJson(b.guest().tableId(), tomorrow(), "10:00", "11:00", 2))));
        fails(404, "Booking not found", guest(put("/api/bookings/"+b.bookingId()+"/cancel").param("cancelToken", b.cancelToken())));
        // The session wins over the slug.
        for(String path:List.of("/api/cart", "/api/session/bill", "/api/tables", "/api/cafe", "/api/item/getAllCategories", "/api/category/getAllCategories")){
            String json=ok(guest(get(path)).header("X-Cafe", b.cafe().slug()));
            assertOnlyA(json);
            assertFalse(json.contains("Item B"), json);
        }
        mockMvc.perform(guest(get("/api/session/bill"))).andExpect(jsonPath("$.people[*].name", contains("Guest A")));
        // A table code wins over the session, and gives a session of its own cafe only.
        String qrB=qrToken(b.cafe(), 2);
        mockMvc.perform(guest(get("/api/tables/"+qrB))).andExpect(status().isOk()).andExpect(jsonPath("$.cafeSlug").value(b.cafe().slug()));
        unchanged();
    }
    @Test
    void sessionOfAnotherCafe_doesNotWorkWithAStaffToken() throws Exception{
        fails(403, "This table session is not yours", admin(get("/api/cart")).header(SESSION, b.guest().token()));
        fails(403, "This table session is not yours", admin(post("/api/orders")).header(SESSION, b.guest().token()));
        fails(403, "This table session is not yours", admin(get("/api/session/bill")).header(SESSION, b.guest().token()));
        fails(404, "Table not found", admin(post("/api/session/start/"+qrToken(b.cafe(), 2))));
        unchanged();
    }
    @Test
    void requestWithoutCafe_seesAndWritesNothing() throws Exception{
        for(String path:List.of("/api/tables", "/api/item/getAllCategories", "/api/category/getAllCategories", "/api/item/category/"+b.categoryId())){
            assertEquals("[]", ok(get(path)));
            assertEquals("[]", ok(get(path).header("X-Cafe", "no-such-cafe")));
        }
        fails(404, "cafe not found", get("/api/cafe"));
        fails(404, "cafe not found", get("/api/cafe").header("X-Cafe", "no-such-cafe"));
        fails(404, "Table not found", json(post("/api/bookings"), bookingJson(b.guest().tableId(), tomorrow(), "10:00", "11:00", 2)));
        fails(404, "Booking not found", put("/api/bookings/"+b.bookingId()+"/cancel").param("cancelToken", b.cancelToken()));
        unchanged();
        TenantContext.set(TenantContext.NONE);
        try{
            assertEquals(0, cafeTableRepository.count());
            assertThrows(Exception.class, ()->cafeTableRepository.saveAndFlush(new CafeTable()));
        }finally{
            TenantContext.clear();
        }
        assertEquals(0, jdbcTemplate.queryForObject("select count(*) from cafe_table where cafe_id=0", Integer.class));
    }
    @Test
    void repositories_canNotCrossCafes() throws Exception{
        Integer cafeA=a.cafe().id();
        Order orderOfB=inCafe(b.cafe().id(), ()->orderRepository.findById(b.orderId()).orElseThrow());
        Category categoryOfB=inCafe(b.cafe().id(), ()->categoryRepository.findById(b.categoryId()).orElseThrow());
        assertTrue(inCafe(cafeA, ()->orderRepository.findById(b.orderId())).isEmpty());
        assertFalse(inCafe(cafeA, ()->orderRepository.existsById(b.orderId())));
        assertEquals(List.of(a.orderId()), inCafe(cafeA, ()->orderRepository.findAll()).stream().map(Order::getId).toList());
        assertEquals(1, inCafe(cafeA, ()->orderRepository.findAllById(List.of(a.orderId(), b.orderId()))).size());
        // Saving or deleting a row of B that someone still holds in memory.
        orderOfB.setTotal(0);
        categoryOfB.setName("Hacked");
        assertThrows(Exception.class, ()->inCafe(cafeA, ()->orderRepository.saveAndFlush(orderOfB)));
        assertThrows(Exception.class, ()->inCafe(cafeA, ()->categoryRepository.saveAndFlush(categoryOfB)));
        TenantContext.run(cafeA, ()->orderRepository.deleteById(b.orderId()));
        try{
            TenantContext.run(cafeA, ()->categoryRepository.delete(categoryOfB));
        }catch(RuntimeException refused){
            // Refusing is as good as doing nothing. The rows are compared below.
        }
        // A new row can not be written into B.
        Category planted=new Category();
        planted.setName("Planted");
        planted.setCafeId(b.cafe().id());
        assertThrows(Exception.class, ()->inCafe(cafeA, ()->categoryRepository.saveAndFlush(planted)));
        // Bulk statements are limited to the cafe too.
        TenantContext.run(cafeA, serviceRequestRepository::deleteAllInBatch);
        assertEquals(0L, inCafe(cafeA, ()->serviceRequestRepository.count()).longValue());
        unchanged();
    }
    // Real server threads are reused between cafes and between guests without a cafe.
    @Test
    void pooledThreads_doNotLeakACafe() throws Exception{
        HttpClient client=HttpClient.newHttpClient();
        List<CompletableFuture<Void>> calls=new ArrayList<>();
        for(int i=0;i<300;i++){
            int turn=i%4;
            HttpRequest.Builder request=HttpRequest.newBuilder(URI.create("http://localhost:"+port+(turn==3?"/api/session/bill?broken":"/api/item/getAllCategories")));
            if(turn<2){
                request.header("X-Cafe", turn==0?a.cafe().slug():b.cafe().slug());
            }
            calls.add(client.sendAsync(request.build(), HttpResponse.BodyHandlers.ofString()).thenAccept(response->{
                if(turn==3){
                    assertEquals(403, response.statusCode());
                }else if(turn==2){
                    assertEquals("[]", response.body());
                }else{
                    assertEquals(List.of(turn==0?"Item A":"Item B"), JsonPath.<List<String>>read(response.body(), "$[*].name"));
                }
            }));
        }
        CompletableFuture.allOf(calls.toArray(CompletableFuture[]::new)).join();
    }
}
