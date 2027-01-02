package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.Statement;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import com.jayway.jsonpath.JsonPath;
import com.smartcafe.smartcafe.config.StartupMigration;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
// The real upgrade: a PostgreSQL database with the schema that was live before the SaaS version, full of old rows,
// opened by this version with the prod profile. old-schema-postgres.sql is Hibernate's own DDL for commit 03e81d7.
@ActiveProfiles("prod")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
public class PostgresUpgradeTest extends IntegrationTest {
    private static final String OLD_PASSWORD="old-admin-password";
    private static EmbeddedPostgres postgres;
    private static Map<String,Long> oldCounts;
    @Autowired
    private JdbcTemplate jdbcTemplate;
    @Autowired
    private StartupMigration startupMigration;
    @Value("${spring.jpa.hibernate.ddl-auto}")
    private String ddlAuto;
    @DynamicPropertySource
    static void startOldDatabase(DynamicPropertyRegistry registry) throws Exception{
        postgres=EmbeddedPostgres.start();
        try(Connection connection=postgres.getPostgresDatabase().getConnection();Statement statement=connection.createStatement()){
            statement.execute(resource("db/old-schema-postgres.sql"));
            statement.execute(resource("db/old-data.sql").replace("{admin}", new BCryptPasswordEncoder().encode(OLD_PASSWORD)));
            oldCounts=new TreeMap<>();
            for(String table:List.of("app_users","booking","cafe_table","cart_item","category","menu_image","menu_item","order_item","orders","table_session")){
                try(var rows=statement.executeQuery("select count(*) from "+table)){
                    rows.next();
                    oldCounts.put(table, rows.getLong(1));
                }
            }
        }
        registry.add("SPRING_DATASOURCE_URL", ()->postgres.getJdbcUrl("postgres", "postgres"));
        registry.add("SPRING_DATASOURCE_USERNAME", ()->"postgres");
        registry.add("SPRING_DATASOURCE_PASSWORD", ()->"");
        registry.add("APP_JWT_SECRET", ()->"upgrade-test-jwt-secret-key-min-32-chars!");
        registry.add("ADMIN_EMAIL", ()->"admin@smartcafe.com");
        registry.add("ADMIN_PASSWORD", ()->"not-used-because-the-admin-exists");
        // application.properties of the tests names H2. In production only application-prod.properties is there.
        registry.add("spring.datasource.driver-class-name", ()->"org.postgresql.Driver");
    }
    private static String resource(String path) throws IOException{
        return new ClassPathResource(path).getContentAsString(StandardCharsets.UTF_8);
    }
    @AfterAll
    static void stopDatabase() throws IOException{
        postgres.close();
    }
    private String oldAdmin() throws Exception{
        return login("admin@smartcafe.com", OLD_PASSWORD);
    }
    private Long count(String sql){
        return jdbcTemplate.queryForObject(sql, Long.class);
    }
    // First, because the other tests add to cafe 1.
    @Test
    @Order(1)
    void oldRows_areAllThere_inCafeOne() throws Exception{
        assertEquals("update", ddlAuto);
        assertTrue(jdbcTemplate.queryForObject("select version()", String.class).startsWith("PostgreSQL 18"));
        oldCounts.forEach((table,rows)->assertEquals(rows, count("select count(*) from "+table+" where cafe_id=1"), table));
        assertEquals(1, count("select count(*) from cafe where id=1 and slug='demo' and name='Smart Cafe' and name_ar='سمارت كافيه' and plan_name='PRO' and not trial and status='ACTIVE' and paid_until='2099-12-31'"));
        for(String table:List.of("booking","cafe_table","cart_item","category","menu_item","order_item","orders","table_session","service_request")){
            assertEquals("NO", jdbcTemplate.queryForObject("select is_nullable from information_schema.columns where table_schema='public' and table_name=? and column_name='cafe_id'", String.class, table), table);
        }
        List<String> indexes=jdbcTemplate.queryForList("select indexname from pg_indexes where schemaname='public'", String.class);
        assertTrue(indexes.containsAll(List.of("idx_orders_cafe_day","idx_orders_session","idx_order_item_order","idx_cart_item_session","idx_table_session_token","idx_table_session_table")), indexes::toString);
        // The old check on role is still there and still fits what the new version writes.
        assertEquals(1, count("select count(*) from pg_constraint where contype='c' and conrelid='app_users'::regclass and pg_get_constraintdef(oid) like '%role%'"));
    }
    @Test
    void oldUsers_getTheirNewRoles() throws Exception{
        assertEquals(List.of("admin@smartcafe.com:SUPER_ADMIN","second@smartcafe.com:ADMIN","helper@smartcafe.com:BARISTA"),
            jdbcTemplate.queryForList("select email||':'||access_role from app_users where id<=3 order by id", String.class));
        mockMvc.perform(as(oldAdmin(), get("/api/auth/me")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("SUPER_ADMIN"))
            .andExpect(jsonPath("$.cafe.id").value(1))
            .andExpect(jsonPath("$.cafe.active").value(true));
        fails(401, "Invalid email or password", json(post("/api/auth/login"), "{\"email\":\"admin@smartcafe.com\",\"password\":\"not-used-because-the-admin-exists\"}"));
        mockMvc.perform(as(login("Second@smartcafe.com ", OLD_PASSWORD), get("/api/staff")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].email", contains("second@smartcafe.com","helper@smartcafe.com")));
    }
    @Test
    void oldOrders_readWell() throws Exception{
        String admin=oldAdmin();
        // 18:05 UTC on the 20th is 20:05 in Cairo. 03:10 UTC on the 21st is 05:10, the next business day.
        mockMvc.perform(as(admin, get("/api/orders").param("date", "2026-12-20")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(2)))
            .andExpect(jsonPath("$[*].number", contains(1, 2)))
            .andExpect(jsonPath("$[0].createdAt").value("2026-12-20T18:05:00.000Z"))
            .andExpect(jsonPath("$[0].subtotal").value(91.0))
            .andExpect(jsonPath("$[0].serviceAmount").value(11.0))
            .andExpect(jsonPath("$[0].total").value(102.0))
            .andExpect(jsonPath("$[0].paymentStatus").value("PAID"))
            .andExpect(jsonPath("$[0].tableNumber").value(1))
            .andExpect(jsonPath("$[0].items[0].name").value("Latte"))
            .andExpect(jsonPath("$[0].items[0].nameAr").value("لاتيه"))
            .andExpect(jsonPath("$[0].items[0].note").value("no sugar"))
            .andExpect(jsonPath("$[0].items[0].options", hasSize(0)))
            .andExpect(jsonPath("$[1].subtotal").value(45.5))
            .andExpect(jsonPath("$[1].serviceAmount").value(5.5));
        mockMvc.perform(as(admin, get("/api/orders").param("date", "2026-12-21")))
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].number").value(1))
            .andExpect(jsonPath("$[0].status").value("CANCELLED"));
        // An order without items keeps its total as subtotal.
        mockMvc.perform(as(admin, get("/api/orders").param("date", "2026-11-20")))
            .andExpect(jsonPath("$[0].subtotal").value(70.0))
            .andExpect(jsonPath("$[0].serviceAmount").value(0.0));
        mockMvc.perform(as(admin, get("/api/orders/5"))).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(5.0));
        mockMvc.perform(as(admin, get("/api/reports/summary").param("from", "2026-12-20").param("to", "2026-12-21")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.revenue").value(102.0))
            .andExpect(jsonPath("$.unpaidTotal").value(51.0))
            .andExpect(jsonPath("$.cancelledTotal").value(22.0))
            .andExpect(jsonPath("$.topItems[0].quantity").value(3));
        mockMvc.perform(as(admin, get("/api/bookings")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].customerName").value("منى"))
            .andExpect(jsonPath("$[0].startTime", startsWith("18:00")))
            .andExpect(jsonPath("$[0].cafeTable.number").value(1));
    }
    @Test
    void oldGuest_keepsSessionCartAndQrCode() throws Exception{
        mockMvc.perform(get("/api/session/bill").header(SESSION, "old-session-1"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.total").value(153.0))
            .andExpect(jsonPath("$.due").value(51.0))
            .andExpect(jsonPath("$.people", hasSize(1)))
            .andExpect(jsonPath("$.people[0].total").value(153.0));
        String cart=ok(get("/api/cart").header(SESSION, "old-session-1"));
        assertEquals(45.5, JsonPath.<Double>read(cart, "$[0].unitPrice"));
        assertEquals("أحمد", read(cart, "$[0].addedBy"));
        mockMvc.perform(post("/api/orders").header(SESSION, "old-session-1"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.subtotal").value(136.5))
            .andExpect(jsonPath("$.serviceAmount").value(16.38))
            .andExpect(jsonPath("$.items[0].note").value("بدون سكر"));
        mockMvc.perform(get("/api/tables/old-qr-1")).andExpect(status().isOk()).andExpect(jsonPath("$.cafeSlug").value("demo"));
        mockMvc.perform(post("/api/session/start/old-qr-1"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.sessionToken").value("old-session-1"))
            .andExpect(jsonPath("$.cafe.slug").value("demo"));
        // A session from before session tokens gets one now.
        mockMvc.perform(post("/api/session/start/old-qr-2")).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(2)).andExpect(jsonPath("$.sessionToken", hasLength(36)));
        mockMvc.perform(get("/api/item/image/11111111-2222-3333-4444-555555555555")).andExpect(status().isOk()).andExpect(header().string("Content-Type", "image/png"));
        mockMvc.perform(get("/api/item/getAllCategories").header("X-Cafe", "demo")).andExpect(jsonPath("$[*].name", contains("Latte")));
    }
    @Test
    void startup_runsAgainWithoutChanges() throws Exception{
        String state="select string_agg(id||':'||coalesce(order_number,0)||':'||coalesce(business_date::text,'-')||':'||coalesce(subtotal,0),',' order by id) from orders where id<=5";
        String before=jdbcTemplate.queryForObject(state, String.class);
        Long cafes=count("select count(*) from cafe");
        startupMigration.run();
        assertEquals(before, jdbcTemplate.queryForObject(state, String.class));
        assertEquals(cafes, count("select count(*) from cafe"));
    }
    @Test
    void newCafe_signsUp_andRunsTheWholeGuestFlow() throws Exception{
        TestCafe cafe=newCafe();
        assertTrue(cafe.id()>1);
        mockMvc.perform(get("/api/item/getAllCategories").header("X-Cafe", cafe.slug())).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/tables").header("X-Cafe", cafe.slug())).andExpect(jsonPath("$[*].number", contains(1, 2, 3, 4)));
        String barista=newStaff(cafe, "BARISTA");
        String cashier=newStaff(cafe, "CASHIER");
        Integer categoryId=addCategory(cafe);
        Integer itemId=addItem(cafe, categoryId, "لاتيه مثلج", 50, "[{\"name\":\"Size\",\"nameAr\":\"الحجم\",\"required\":true,\"multiple\":false,\"choices\":[{\"name\":\"Small\",\"nameAr\":\"صغير\",\"price\":0},{\"name\":\"Large\",\"nameAr\":\"كبير\",\"price\":15.5}]}]");
        String menu=ok(get("/api/item/getAllCategories").header("X-Cafe", cafe.slug()));
        String large=read(menu, "$[0].options[0].choices[1].id");
        Guest guest=sitAt(cafe, 3);
        ok(addToCart(guest, itemId, 2, "سارة", large));
        ok(as(guest, json(post("/api/service-requests"), "{\"type\":\"WAITER\"}")));
        String order=ok(as(guest, post("/api/orders")));
        Integer orderId=read(order, "$.id");
        assertEquals(1, JsonPath.<Integer>read(order, "$.number"));
        assertEquals(146.72, JsonPath.<Double>read(order, "$.total"));
        assertEquals("كبير", read(order, "$.items[0].options[0].nameAr"));
        ok(as(barista, put("/api/orders/"+orderId+"/status").param("status", "READY")));
        ok(as(barista, put("/api/orders/"+orderId+"/status").param("status", "DELIVERED")));
        ok(as(guest, post("/api/orders/"+orderId+"/pay").param("method", "INSTAPAY")));
        fails(400, "table has unpaid orders", as(cashier, put("/api/session/end/"+guest.tableId())));
        ok(as(cashier, put("/api/orders/"+orderId+"/confirm-payment")));
        ok(as(cashier, put("/api/session/end/"+guest.tableId())));
        mockMvc.perform(as(barista, get("/api/service-requests"))).andExpect(jsonPath("$", hasSize(0)));
        ok(json(post("/api/bookings"), bookingJson(guest.tableId(), tomorrow(), "18:00", "20:00", 2)).header("X-Cafe", cafe.slug()));
        fails(409, "Table already booked for this time", json(post("/api/bookings"), bookingJson(guest.tableId(), tomorrow(), "19:00", "21:00", 2)).header("X-Cafe", cafe.slug()));
        String today=java.time.LocalDate.now(com.smartcafe.smartcafe.service.CafeClock.ZONE).toString();
        mockMvc.perform(as(cafe.token(), get("/api/reports/summary").param("from", today).param("to", today))).andExpect(status().isOk());
        assertTrue(ok(as(cafe.token(), get("/api/reports/orders.csv").param("from", java.time.LocalDate.parse(today).minusDays(1).toString()).param("to", today))).contains("2x لاتيه مثلج"));
        // The platform owner sees both cafes, the new owner sees none of the old data.
        mockMvc.perform(as(oldAdmin(), get("/api/admin/cafes").param("query", cafe.slug())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].ownerEmail").value(cafe.email()))
            .andExpect(jsonPath("$[0].tables").value(4))
            .andExpect(jsonPath("$[0].ordersLast30").value(1))
            .andExpect(jsonPath("$[0].lastOrderAt", endsWith("Z")));
        mockMvc.perform(as(oldAdmin(), post("/api/admin/cafes/"+cafe.id()+"/payments").contentType("application/json").content("{\"months\":1,\"amount\":599,\"method\":\"INSTAPAY\",\"note\":\"شهر\"}"))).andExpect(status().isOk());
        mockMvc.perform(as(oldAdmin(), get("/api/admin/overview"))).andExpect(status().isOk()).andExpect(jsonPath("$.revenueThisMonth").value(599.0));
        fails(403, "not allowed", as(cafe.token(), get("/api/admin/overview")));
        fails(404, "order not found", as(cafe.token(), get("/api/orders/1")));
    }
    @Test
    void oldPhotos_areNeverCleanedUp() throws Exception{
        String admin=oldAdmin();
        MockMultipartFile photo=new MockMultipartFile("file", new byte[]{(byte)0x89,'P','N','G','\r','\n',0x1A,'\n'});
        String forgotten=read(ok(as(admin, multipart("/api/item/uploadImage").file(photo))), "$.url");
        jdbcTemplate.update("update menu_image set created_at=created_at-interval '25 hours' where id=?", forgotten.substring(forgotten.lastIndexOf('/')+1));
        ok(as(admin, multipart("/api/item/uploadImage").file(photo)));
        fails(404, "image not found", get(forgotten));
        // Nobody uses this one either, but it is from before the upgrade and has no date.
        mockMvc.perform(get("/api/item/image/66666666-7777-8888-9999-000000000000")).andExpect(status().isOk());
        mockMvc.perform(get("/api/item/image/11111111-2222-3333-4444-555555555555")).andExpect(status().isOk());
    }
    // A start that failed half way has used up id 1, but old rows still wait for cafe 1.
    @Test
    void firstCafe_getsIdOne_evenWhenTheSequenceIsPastIt(){
        jdbcTemplate.update("update cafe set id=900000,slug='moved' where id=1");
        try{
            startupMigration.run();
            assertEquals("demo", jdbcTemplate.queryForObject("select slug from cafe where id=1", String.class));
        }finally{
            jdbcTemplate.update("delete from cafe where id=1");
            jdbcTemplate.update("update cafe set id=1,slug='demo' where id=900000");
        }
    }
    // The upgrade has to be over before the web server takes the first request.
    @Test
    void upgrade_isNotALateStartupRunner(){
        assertFalse(org.springframework.boot.CommandLineRunner.class.isAssignableFrom(StartupMigration.class));
        assertTrue(org.springframework.beans.factory.SmartInitializingSingleton.class.isAssignableFrom(StartupMigration.class));
    }
    @Test
    void emailConflict_isCleanOnPostgres() throws Exception{
        TestCafe cafe=newCafe();
        fails(409, "email already used", json(post("/api/signup"), signupJson("Again", cafe.email().toUpperCase())));
    }
    // PostgreSQL really runs these side by side, so the row locks have to hold.
    @Test
    void parallelRequests_neverDoubleAnything() throws Exception{
        TestCafe cafe=newCafe();
        Integer itemId=addItem(cafe, "Tea", 10);
        String qr=qrToken(cafe, 1);
        assertEquals(1, parallel(6, ()->JsonPath.<Integer>read(ok(post("/api/session/start/"+qr)), "$.id")).stream().distinct().count());
        assertEquals(1, count("select count(*) from table_session where cafe_id="+cafe.id()+" and status='ACTIVE'"));
        Guest guest=sitAt(cafe, 1);
        ok(addToCart(guest, itemId, 1, "A"));
        List<Integer> statuses=parallel(6, ()->mockMvc.perform(as(guest, post("/api/orders"))).andReturn().getResponse().getStatus());
        assertEquals(1, statuses.stream().filter(s->s==200).count(), statuses::toString);
        assertEquals(1, count("select count(*) from orders where cafe_id="+cafe.id()));
        List<Guest> guests=List.of(sitAt(cafe, 2), sitAt(cafe, 3), sitAt(cafe, 4));
        for(int round=0;round<4;round++){
            for(Guest g:guests){
                ok(addToCart(g, itemId, 1, "A"));
            }
            var next=guests.iterator();
            parallel(3, ()->{
                Guest g;
                synchronized(guests){
                    g=next.next();
                }
                return ok(as(g, post("/api/orders")));
            });
        }
        assertEquals("1,2,3,4,5,6,7,8,9,10,11,12,13", jdbcTemplate.queryForObject("select string_agg(order_number::text,',' order by order_number) from orders where cafe_id="+cafe.id(), String.class));
        List<Integer> bookings=parallel(6, ()->mockMvc.perform(json(post("/api/bookings"), bookingJson(guest.tableId(), tomorrow(), "18:00", "20:00", 2)).header("X-Cafe", cafe.slug())).andReturn().getResponse().getStatus());
        assertEquals(1, bookings.stream().filter(s->s==200).count(), bookings::toString);
        assertEquals(5, bookings.stream().filter(s->s==409).count(), bookings::toString);
    }
    @Test
    void platformOwner_managesACafe_onPostgres() throws Exception{
        String admin=oldAdmin();
        TestCafe cafe=newCafe();
        Guest guest=sitAt(cafe, 1);
        String order=order(guest, addItem(cafe, "Tea", 10), 2, "A");
        ok(as(cafe.token(), put("/api/orders/"+read(order, "$.id")+"/confirm-payment")));
        mockMvc.perform(as(admin, get("/api/admin/cafes/"+cafe.id()+"/activity")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.today.revenue").value(22.4))
            .andExpect(jsonPath("$.today.orders").value(1))
            .andExpect(jsonPath("$.days", hasSize(14)))
            .andExpect(jsonPath("$.days[13].revenue").value(22.4))
            .andExpect(jsonPath("$.topItems[0].name").value("Tea"))
            .andExpect(jsonPath("$.topItems[0].quantity").value(2));
        mockMvc.perform(as(admin, get("/api/admin/cafes").param("query", cafe.slug()))).andExpect(jsonPath("$[0].revenueToday").value(22.4)).andExpect(jsonPath("$[0].hasOwner").value(true));
        mockMvc.perform(as((String)read(ok(as(admin, post("/api/admin/cafes/"+cafe.id()+"/support"))), "$.token"), get("/api/auth/me"))).andExpect(status().isOk()).andExpect(jsonPath("$.cafe.id").value(cafe.id()));
        mockMvc.perform(as(admin, get("/api/admin/cafes/"+cafe.id()+"/support"))).andExpect(status().isOk()).andExpect(jsonPath("$[*].email", contains("admin@smartcafe.com")));
        // The lock on the cafe row lets only one of these create the owner. The others renew the password.
        jdbcTemplate.update("delete from app_users where cafe_id=?", cafe.id());
        List<Integer> statuses=parallel(4, ()->mockMvc.perform(as(admin, json(post("/api/admin/cafes/"+cafe.id()+"/owner-access"), "{\"ownerName\":\"New\",\"email\":\"new-"+cafe.email()+"\"}"))).andReturn().getResponse().getStatus());
        assertEquals(List.of(200, 200, 200, 200), statuses);
        assertEquals(1, count("select count(*) from app_users where cafe_id="+cafe.id()));
    }
    private <T> List<T> parallel(int times,Callable<T> work) throws Exception{
        ExecutorService pool=Executors.newFixedThreadPool(times);
        try{
            List<T> results=new java.util.ArrayList<>();
            for(Future<T> future:pool.invokeAll(java.util.Collections.nCopies(times, work))){
                results.add(future.get());
            }
            return results;
        }finally{
            pool.shutdown();
        }
    }
}
