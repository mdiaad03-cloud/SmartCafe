package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import javax.crypto.SecretKey;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import com.smartcafe.smartcafe.dto.StaffUser;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.service.CafeClock;
import com.smartcafe.smartcafe.service.PlatformService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
// The platform owner enters one cafe as its owner. A platform owner of its own, so that the other tests keep theirs.
public class SupportEntryTest extends IntegrationTest {
    @Autowired
    private JdbcTemplate jdbcTemplate;
    @Autowired
    private AppUsersRepository appUsersRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;
    @Autowired
    private PlatformService platformService;
    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping mappings;
    @Value("${app.jwt.secret}")
    private String secret;
    private AppUsers owner;
    private String admin;
    private TestCafe cafe;
    private TestCafe other;
    @BeforeEach
    void setup() throws Exception{
        AppUsers user=new AppUsers();
        user.setName("Private Name");
        user.setEmail(unique("platform")+"@platform.test");
        user.setPassword(passwordEncoder.encode(PASSWORD));
        user.changeAccessRole("SUPER_ADMIN");
        user.setCafeId(1);
        user.setActive(true);
        user.setTokenVersion(0);
        owner=appUsersRepository.save(user);
        admin=login(owner.getEmail(), PASSWORD);
        cafe=newCafe();
        other=newCafe();
    }
    @AfterEach
    void removeOwner(){
        appUsersRepository.deleteById(owner.getId());
    }
    private static String path(Integer cafeId){
        return "/api/admin/cafes/"+cafeId+"/support";
    }
    private String enter(TestCafe target) throws Exception{
        return read(ok(as(admin, post(path(target.id())))), "$.token");
    }
    // The same cafe with the support token in place of the owner's, for the helpers of IntegrationTest.
    private TestCafe inSupport(TestCafe target) throws Exception{
        return new TestCafe(target.id(), target.slug(), target.email(), enter(target));
    }
    private long countEntries(){
        return jdbcTemplate.queryForObject("select count(*) from support_entry", Long.class);
    }
    private String ownerRow(){
        return jdbcTemplate.queryForMap("select * from app_users where id=?", owner.getId()).toString();
    }
    private void assertSignedOut(String token) throws Exception{
        fails(401, "not signed in", as(token, get("/api/auth/me")));
        fails(401, "not signed in", as(token, get("/api/orders")));
    }
    private static MockHttpServletRequestBuilder changePassword(String token,String current,String next){
        return as(token, json(post("/api/auth/change-password"), "{\"currentPassword\":\""+current+"\",\"newPassword\":\""+next+"\"}"));
    }
    @Test
    void entry_answersAsTheOwnerOfThatCafe() throws Exception{
        String body=ok(as(admin, post(path(cafe.id()))));
        String support=read(body, "$.token");
        for(String answer:List.of(body, ok(as(support, get("/api/auth/me"))))){
            assertEquals(owner.getEmail(), read(answer, "$.email"));
            assertEquals("Smart Cafe", read(answer, "$.name"));
            assertEquals("ADMIN", read(answer, "$.role"));
            assertEquals(cafe.id(), read(answer, "$.cafe.id"));
            assertEquals(cafe.slug(), read(answer, "$.cafe.slug"));
            assertEquals("ACTIVE", read(answer, "$.cafe.status"));
        }
        mockMvc.perform(as(support, get("/api/auth/me"))).andExpect(jsonPath("$.token").doesNotExist());
        // The own sign-in goes on as before.
        mockMvc.perform(as(admin, get("/api/auth/me")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Private Name"))
            .andExpect(jsonPath("$.role").value("SUPER_ADMIN"))
            .andExpect(jsonPath("$.cafe.id").value(1));
    }
    @Test
    void support_runsTheWholeCafe() throws Exception{
        TestCafe support=inSupport(cafe);
        String token=support.token();
        Integer categoryId=addCategory(support);
        Integer itemId=addItem(support, categoryId, "Tea", 10, null);
        ok(as(token, json(put("/api/item/updateItem/"+itemId), itemJson("Green Tea", 20, categoryId, null))));
        ok(as(token, json(post("/api/tables/addTable"), "{\"number\":5,\"seats\":2}")));
        Guest guest=sitAt(support, 1);
        ok(as(token, json(put("/api/tables/"+guest.tableId()), "{\"number\":1,\"seats\":8}")));
        String order=order(guest, itemId, 1, "A");
        mockMvc.perform(as(token, get("/api/orders"))).andExpect(status().isOk()).andExpect(jsonPath("$[*].id", contains((Integer)read(order, "$.id"))));
        ok(as(token, json(put("/api/cafe/settings"), "{\"name\":\"Fixed by support\",\"serviceRate\":0.1}")));
        newStaff(support, "CASHIER");
        mockMvc.perform(as(token, get("/api/staff"))).andExpect(status().isOk()).andExpect(jsonPath("$[*].role", contains("ADMIN", "CASHIER")));
        String today=LocalDate.now(CafeClock.ZONE).toString();
        String yesterday=LocalDate.now(CafeClock.ZONE).minusDays(1).toString();
        mockMvc.perform(as(token, get("/api/reports/summary").param("from", yesterday).param("to", today))).andExpect(status().isOk()).andExpect(jsonPath("$.ordersCount").value(1));
        assertTrue(ok(as(token, get("/api/reports/orders.csv").param("from", yesterday).param("to", today))).contains("Green Tea"));
        // Guests and the owner, who stays signed in, see the changes. The other cafe has none of them.
        for(Supplier<MockHttpServletRequestBuilder> reader:List.<Supplier<MockHttpServletRequestBuilder>>of(()->get("/api/item/getAllCategories").header("X-Cafe", cafe.slug()), ()->as(cafe.token(), get("/api/item/getAllCategories")))){
            mockMvc.perform(reader.get()).andExpect(status().isOk()).andExpect(jsonPath("$[*].name", contains("Green Tea")));
        }
        mockMvc.perform(as(cafe.token(), get("/api/auth/me"))).andExpect(jsonPath("$.name").value("Owner")).andExpect(jsonPath("$.cafe.name").value("Fixed by support"));
        mockMvc.perform(as(cafe.token(), get("/api/tables"))).andExpect(jsonPath("$", hasSize(5))).andExpect(jsonPath("$[0].seats").value(8));
        mockMvc.perform(as(other.token(), get("/api/item/getAllCategories"))).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(as(other.token(), get("/api/tables"))).andExpect(jsonPath("$", hasSize(4)));
        mockMvc.perform(as(other.token(), get("/api/staff"))).andExpect(jsonPath("$", hasSize(1)));
        // The plan of the cafe counts, not the one of the platform owner.
        changeCafe(cafe.id(), c->c.setPlan("BASIC"));
        fails(403, "upgrade your plan", as(token, get("/api/staff")));
        ok(as(token, get("/api/orders")));
    }
    @Test
    void support_canNotReachAnotherCafe() throws Exception{
        Integer categoryId=addCategory(other);
        Integer itemId=addItem(other, categoryId, "Juice", 10, null);
        Guest guest=sitAt(other, 1);
        Integer orderId=read(order(guest, itemId, 1, "B"), "$.id");
        Integer otherOwner=appUsersRepository.findByEmail(other.email()).orElseThrow().getId();
        Integer ownCategory=addCategory(cafe);
        String token=enter(cafe);
        Map<Supplier<MockHttpServletRequestBuilder>,String> requests=new LinkedHashMap<>();
        requests.put(()->json(put("/api/category/updateCategory/"+categoryId), "{\"name\":\"Hacked\"}"), "category not found");
        requests.put(()->json(put("/api/item/updateItem/"+itemId), itemJson("Hacked", 1, ownCategory, null)), "menu item not found");
        requests.put(()->delete("/api/item/deleteItem/"+itemId), "menu item not found");
        requests.put(()->json(put("/api/tables/"+guest.tableId()), "{\"number\":9,\"seats\":1}"), "Table not found");
        requests.put(()->post("/api/tables/"+guest.tableId()+"/rotate-qr"), "Table not found");
        requests.put(()->get("/api/orders/"+orderId), "order not found");
        requests.put(()->put("/api/orders/"+orderId+"/confirm-payment"), "order not found");
        requests.put(()->put("/api/orders/"+orderId+"/status").param("status", "CANCELLED"), "order not found");
        requests.put(()->json(put("/api/staff/"+otherOwner), "{\"name\":\"Hacked\",\"role\":\"BARISTA\",\"active\":false}"), "user not found");
        for(Map.Entry<Supplier<MockHttpServletRequestBuilder>,String> request:requests.entrySet()){
            // The cafe headers of the other cafe do not help.
            fails(404, request.getValue(), as(token, request.getKey().get()).header("X-Cafe", other.slug()).header(SESSION, guest.token()));
        }
        fails(403, "This table session is not yours", as(token, as(guest, get("/api/session/bill"))));
        mockMvc.perform(as(token, get("/api/orders")).header("X-Cafe", other.slug())).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(as(other.token(), get("/api/orders/"+orderId))).andExpect(jsonPath("$.status").value("PENDING")).andExpect(jsonPath("$.paidBy").isEmpty());
        mockMvc.perform(as(other.token(), get("/api/item/getAllCategories"))).andExpect(jsonPath("$[*].name", contains("Juice")));
    }
    @Test
    void support_reachesNoPlatformRoute() throws Exception{
        String token=enter(cafe);
        long before=countEntries();
        List<String> routes=new ArrayList<>();
        mappings.getHandlerMethods().keySet().forEach(info->info.getPatternValues().stream().filter(path->path.startsWith("/api/admin"))
            .forEach(path->info.getMethodsCondition().getMethods().forEach(method->routes.add(method+" "+path))));
        assertTrue(routes.size()>=10&&routes.contains("POST /api/admin/cafes/{id}/support"), routes::toString);
        for(String route:routes){
            for(TestCafe target:List.of(cafe, other)){
                String[] parts=route.split(" ");
                fails(403, "not allowed", as(token, json(request(HttpMethod.valueOf(parts[0]), parts[1].replace("{id}", target.id().toString())), "{\"status\":\"SUSPENDED\"}")));
            }
        }
        assertEquals(before, countEntries());
        assertEquals("ACTIVE", cafeRepository.findById(other.id()).orElseThrow().getStatus());
    }
    @Test
    void support_canNotTouchTheAccountOfThePlatformOwner() throws Exception{
        String token=enter(cafe);
        String before=ownerRow();
        fails(403, "not available in support mode", changePassword(token, PASSWORD, "new-password"));
        fails(403, "not available in support mode", changePassword(token, "wrong-password", "x"));
        for(String body:List.of("{\"name\":\"Changed\"}", "{}")){
            fails(403, "not available in support mode", as(token, json(put("/api/auth/profile"), body)));
        }
        assertEquals(before, ownerRow());
        // The same account through the staff screen.
        String list=ok(as(token, get("/api/staff")));
        assertEquals(List.of(cafe.email()), read(list, "$[*].email"));
        fails(404, "user not found", as(token, json(put("/api/staff/"+owner.getId()), "{\"name\":\"Changed\",\"role\":\"ADMIN\",\"active\":false,\"password\":\"new-password\"}")));
        fails(409, "email already used", as(token, json(post("/api/staff"), staffJson("X", owner.getEmail(), "ADMIN"))));
        assertEquals(before, ownerRow());
        // The owner of the cafe is not "your own access" here.
        ok(as(token, json(put("/api/staff/"+read(list, "$[0].id")), "{\"name\":\"Mona\",\"role\":\"ADMIN\",\"active\":true,\"password\":\"reset-password\"}")));
        ok(as(login(cafe.email(), "reset-password"), get("/api/auth/me")));
        ok(as(admin, json(put("/api/auth/profile"), "{\"name\":\"Changed\"}")));
    }
    @Test
    void support_endsWithThePlatformOwnersAccess() throws Exception{
        String token=enter(cafe);
        ok(as(token, get("/api/auth/me")));
        admin=read(ok(changePassword(admin, PASSWORD, "new-password")), "$.token");
        assertSignedOut(token);
        String second=enter(cafe);
        ok(as(second, get("/api/auth/me")));
        jdbcTemplate.update("update app_users set active=? where id=?", false, owner.getId());
        assertSignedOut(second);
        jdbcTemplate.update("update app_users set active=? where id=?", true, owner.getId());
        String third=enter(cafe);
        ok(as(third, get("/api/auth/me")));
        jdbcTemplate.update("update app_users set access_role='ADMIN' where id=?", owner.getId());
        assertSignedOut(third);
        ok(as(admin, get("/api/auth/me")));
        fails(403, "not allowed", as(admin, post(path(cafe.id()))));
    }
    // The password changes between the check of the token and the entry.
    @Test
    void entry_isRefused_whenThePasswordChangesMeanwhile(){
        long before=countEntries();
        StaffUser signedIn=appUsersRepository.findStaffUser(owner.getId()).orElseThrow();
        jdbcTemplate.update("update app_users set token_version=1 where id=?", owner.getId());
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(signedIn, null, List.of()));
        try{
            assertEquals(401, assertThrows(BusinessException.class, ()->platformService.enterCafe(cafe.id())).getStatus().value());
        }finally{
            SecurityContextHolder.clearContext();
        }
        assertEquals(before, countEntries());
    }
    private String forged(Integer userId,Object cafeId,long lifetimeMs){
        SecretKey key=Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        return Jwts.builder().subject(userId.toString()).claim("ver", 0).claim("cafe", cafeId).expiration(new Date(System.currentTimeMillis()+lifetimeMs)).signWith(key).compact();
    }
    @Test
    void expiredAndMisusedSupportTokens_areRefused() throws Exception{
        ok(as(forged(owner.getId(), cafe.id(), 60000), get("/api/auth/me")));
        assertSignedOut(forged(owner.getId(), cafe.id(), -60000));
        assertSignedOut(forged(owner.getId(), 999999999, 60000));
        assertSignedOut(forged(owner.getId(), cafe.id().toString(), 60000));
        // A good signature on the account of a cafe's own staff, with the claim on any cafe.
        String cashier=unique("cashier")+"@cafe.test";
        ok(as(cafe.token(), json(post("/api/staff"), staffJson("X", cashier, "CASHIER"))));
        for(String email:List.of(cafe.email(), cashier)){
            Integer id=appUsersRepository.findByEmail(email).orElseThrow().getId();
            ok(as(forged(id, null, 60000), get("/api/auth/me")));
            for(Integer target:List.of(other.id(), cafe.id(), 1)){
                assertSignedOut(forged(id, target, 60000));
            }
        }
    }
    @Test
    void endpoints_areForThePlatformOwnerOnly() throws Exception{
        Guest guest=sitAt(cafe, 1);
        long before=countEntries();
        List<String> staff=List.of(cafe.token(), newStaff(cafe, "CASHIER"), newStaff(cafe, "BARISTA"));
        for(Supplier<MockHttpServletRequestBuilder> request:List.<Supplier<MockHttpServletRequestBuilder>>of(()->post(path(cafe.id())), ()->get(path(cafe.id())), ()->post(path(other.id())))){
            for(String token:staff){
                fails(403, "not allowed", as(token, request.get()));
            }
            fails(401, "not signed in", as(guest, request.get()));
            fails(401, "not signed in", request.get());
        }
        assertEquals(before, countEntries());
    }
    @Test
    void everyEntry_isRecorded() throws Exception{
        long before=countEntries();
        clock.set(LocalDate.of(2027, 1, 10).atTime(12, 0));
        enter(cafe);
        clock.set(LocalDate.of(2027, 1, 10).atTime(13, 30));
        enter(cafe);
        mockMvc.perform(as(admin, get(path(cafe.id()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(2)))
            .andExpect(jsonPath("$[0].length()").value(3))
            .andExpect(jsonPath("$[0].id").isNumber())
            .andExpect(jsonPath("$[*].email", contains(owner.getEmail(), owner.getEmail())))
            .andExpect(jsonPath("$[*].createdAt", contains("2027-01-10T11:30:00.000Z", "2027-01-10T10:00:00.000Z")));
        fails(400, "platform cafe has no separate owner", as(admin, post(path(1))));
        fails(404, "cafe not found", as(admin, post(path(999999))));
        fails(404, "cafe not found", as(admin, get(path(999999))));
        assertEquals(before+2, countEntries());
        assertEquals("[]", ok(as(admin, get(path(other.id())))));
        // Only the newest five are listed.
        for(int minute=1;minute<=4;minute++){
            clock.set(LocalDate.of(2027, 1, 11).atTime(12, minute));
            enter(cafe);
        }
        mockMvc.perform(as(admin, get(path(cafe.id()))))
            .andExpect(jsonPath("$", hasSize(5)))
            .andExpect(jsonPath("$[0].createdAt").value("2027-01-11T10:04:00.000Z"))
            .andExpect(jsonPath("$[4].createdAt").value("2027-01-10T11:30:00.000Z"));
        assertEquals(before+6, countEntries());
    }
    @Test
    void withoutARecord_thereIsNoToken() throws Exception{
        jdbcTemplate.execute("alter table support_entry rename to support_entry_gone");
        try{
            MockHttpServletResponse response=mockMvc.perform(as(admin, post(path(cafe.id())))).andReturn().getResponse();
            assertEquals(500, response.getStatus());
            assertEquals("{\"error\":\"something went wrong\"}", response.getContentAsString());
        }finally{
            jdbcTemplate.execute("alter table support_entry_gone rename to support_entry");
        }
        ok(as(admin, post(path(cafe.id()))));
    }
    @Test
    void suspendedAndExpiredCafes_canBeEntered() throws Exception{
        ok(as(admin, json(put("/api/admin/cafes/"+cafe.id()), "{\"status\":\"SUSPENDED\"}")));
        mockMvc.perform(as(admin, post(path(cafe.id())))).andExpect(status().isOk()).andExpect(jsonPath("$.cafe.status").value("SUSPENDED")).andExpect(jsonPath("$.cafe.active").value(false));
        TestCafe support=inSupport(cafe);
        Integer itemId=addItem(support, "Tea", 10);
        ok(as(support.token(), put("/api/item/updateAvailability/"+itemId).param("available", "false")));
        fails(423, "cafe is not accepting orders", as(support.token(), post("/api/session/start/"+qrToken(support, 1))));
        fails(423, "cafe is not accepting orders", post("/api/session/start/"+qrToken(support, 1)));
        endSubscription(other);
        mockMvc.perform(as(enter(other), get("/api/auth/me"))).andExpect(status().isOk()).andExpect(jsonPath("$.cafe.status").value("ACTIVE")).andExpect(jsonPath("$.cafe.active").value(false));
    }
    @Test
    void orders_showSmartCafe_neverTheEmail() throws Exception{
        Integer itemId=addItem(cafe, "Tea", 10);
        Guest guest=sitAt(cafe, 1);
        Integer paid=read(order(guest, itemId, 1, "A"), "$.id");
        Integer cancelled=read(order(guest, itemId, 1, "A"), "$.id");
        String token=enter(cafe);
        assertEquals("Smart Cafe", read(ok(as(token, put("/api/orders/"+paid+"/confirm-payment"))), "$.paidBy"));
        assertEquals("Smart Cafe", read(ok(as(token, put("/api/orders/"+cancelled+"/status").param("status", "CANCELLED"))), "$.cancelledBy"));
        for(String seen:List.of(ok(as(guest, get("/api/orders/"+paid))), ok(as(guest, get("/api/session/bill"))), ok(as(cafe.token(), get("/api/orders"))))){
            assertTrue(seen.contains("\"Smart Cafe\""), seen);
            assertFalse(seen.contains(owner.getEmail())||seen.contains("Private Name"), seen);
        }
    }
}
