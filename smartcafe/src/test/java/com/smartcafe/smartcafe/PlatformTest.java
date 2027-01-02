package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.time.LocalDate;
import java.util.List;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import com.jayway.jsonpath.JsonPath;
import com.smartcafe.smartcafe.dto.NewCafeView;
import com.smartcafe.smartcafe.dto.OwnerAccessView;
import com.smartcafe.smartcafe.service.CafeClock;
// What the platform owner does with other people's cafes. Passwords are compared with assertTrue, so a failure does not print them.
@ExtendWith(OutputCaptureExtension.class)
public class PlatformTest extends IntegrationTest {
    private static final String GENERATED="[A-HJ-NP-Za-km-z2-9]{12}";
    @Autowired
    private JdbcTemplate jdbcTemplate;
    @Autowired
    private CafeClock cafeClock;
    private static String cafeJson(String name,String email,String plan){
        return "{\"cafeName\":\""+name+"\",\"ownerName\":\"Mona\",\"phone\":\"01000000000\",\"email\":\""+email+"\",\"plan\":"+plan+"}";
    }
    private static MockHttpServletRequestBuilder loginRequest(String email,String password){
        return json(post("/api/auth/login"), "{\"email\":\""+email+"\",\"password\":\""+password+"\"}");
    }
    private String cafeRow(TestCafe cafe) throws Exception{
        return ok(as(superAdmin(), get("/api/admin/cafes").param("query", cafe.slug())));
    }
    private MockHttpServletRequestBuilder ownerAccess(Integer cafeId,String body) throws Exception{
        MockHttpServletRequestBuilder request=as(superAdmin(), post("/api/admin/cafes/"+cafeId+"/owner-access"));
        return body==null?request:json(request, body);
    }
    private String activity(TestCafe cafe) throws Exception{
        return ok(as(superAdmin(), get("/api/admin/cafes/"+cafe.id()+"/activity")));
    }
    private void pay(TestCafe cafe,String order) throws Exception{
        ok(as(cafe.token(), put("/api/orders/"+read(order, "$.id")+"/confirm-payment")));
    }
    private void cancel(TestCafe cafe,String order) throws Exception{
        ok(as(cafe.token(), put("/api/orders/"+read(order, "$.id")+"/status").param("status", "CANCELLED").param("reason", "test")));
    }
    private void moveToDay(String order,LocalDate day){
        Integer id=read(order, "$.id");
        jdbcTemplate.update("update orders set business_date=? where id=?", day, id);
    }
    @Test
    void newCafe_worksLikeASignup(CapturedOutput output) throws Exception{
        String email=unique("made")+"@cafe.test";
        String name=unique("Made Cafe ");
        String body=ok(as(superAdmin(), json(post("/api/admin/cafes"), cafeJson(name, " "+email.toUpperCase(), "\"BASIC\""))));
        String password=read(body, "$.password");
        Integer id=read(body, "$.cafe.id");
        assertEquals(email, read(body, "$.email"));
        assertTrue(password.matches(GENERATED));
        assertEquals("BASIC", read(body, "$.cafe.plan"));
        assertEquals(true, read(body, "$.cafe.trial"));
        assertEquals(true, read(body, "$.cafe.active"));
        assertEquals(cafeClock.today().plusDays(14).toString(), read(body, "$.cafe.paidUntil"));
        assertEquals("Mona", read(body, "$.cafe.ownerName"));
        String signedIn=ok(loginRequest(email, password));
        assertEquals("ADMIN", read(signedIn, "$.role"));
        assertEquals(id, read(signedIn, "$.cafe.id"));
        String token=read(signedIn, "$.token");
        mockMvc.perform(as(token, get("/api/tables/qr-codes"))).andExpect(status().isOk()).andExpect(jsonPath("$[*].number", contains(1, 2, 3, 4)));
        String slug=read(body, "$.cafe.slug");
        mockMvc.perform(get("/api/tables").header("X-Cafe", slug)).andExpect(jsonPath("$", hasSize(4)));
        mockMvc.perform(as(superAdmin(), get("/api/admin/cafes").param("query", email)))
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].id").value(id))
            .andExpect(jsonPath("$[0].name").value(name))
            .andExpect(jsonPath("$[0].tables").value(4))
            .andExpect(jsonPath("$[0].hasOwner").value(true))
            .andExpect(jsonPath("$[0].ordersToday").value(0))
            .andExpect(jsonPath("$[0].revenueToday").value(0.0))
            .andExpect(jsonPath("$[0].password").doesNotExist());
        String stored=jdbcTemplate.queryForObject("select password from app_users where email=?", String.class, email);
        assertTrue(stored.startsWith("$2")&&!stored.contains(password));
        assertFalse(output.getAll().contains(password));
        assertFalse(new NewCafeView(null, email, password).toString().contains(password));
        assertFalse(new OwnerAccessView(email, password).toString().contains(password));
        // PRO when no plan is named, and another password every time.
        String second=ok(as(superAdmin(), json(post("/api/admin/cafes"), cafeJson("كافيه", unique("made")+"@cafe.test", "null"))));
        assertEquals("PRO", read(second, "$.cafe.plan"));
        assertEquals("كافيه", read(second, "$.cafe.nameAr"));
        assertFalse(password.equals(read(second, "$.password")));
    }
    @Test
    void newCafe_refusesBadInput_andLeavesNothing() throws Exception{
        TestCafe other=newCafe();
        String admin=superAdmin();
        String email=unique("never")+"@cafe.test";
        long cafes=cafeRepository.count();
        Long tables=jdbcTemplate.queryForObject("select count(*) from cafe_table", Long.class);
        for(String plan:List.of("\"FREE\"", "\"\"", "\"pro\"")){
            fails(400, "invalid plan", as(admin, json(post("/api/admin/cafes"), cafeJson("X", email, plan))));
        }
        fails(400, "cafe name is required", as(admin, json(post("/api/admin/cafes"), cafeJson(" ", email, "null"))));
        fails(400, "name is required", as(admin, json(post("/api/admin/cafes"), cafeJson("X", email, "null").replace("Mona", ""))));
        fails(400, "invalid phone number", as(admin, json(post("/api/admin/cafes"), cafeJson("X", email, "null").replace("01000000000", "12"))));
        fails(400, "invalid email", as(admin, json(post("/api/admin/cafes"), cafeJson("X", "not-an-email", "null"))));
        fails(409, "email already used", as(admin, json(post("/api/admin/cafes"), cafeJson("X", other.email().toUpperCase(), "null"))));
        assertEquals(cafes, cafeRepository.count());
        assertEquals(tables, jdbcTemplate.queryForObject("select count(*) from cafe_table", Long.class));
        assertEquals(0, jdbcTemplate.queryForObject("select count(*) from app_users where email=?", Long.class, email));
    }
    @Test
    void platformRoutes_areForThePlatformOwnerOnly() throws Exception{
        TestCafe cafe=newCafe();
        Guest guest=sitAt(cafe, 1);
        String email=unique("never")+"@cafe.test";
        List<Supplier<MockHttpServletRequestBuilder>> requests=List.of(
            ()->json(post("/api/admin/cafes"), cafeJson("X", email, "null")),
            ()->post("/api/admin/cafes/"+cafe.id()+"/owner-access"),
            ()->get("/api/admin/cafes/"+cafe.id()+"/activity"));
        List<String> staff=List.of(cafe.token(), newStaff(cafe, "CASHIER"), newStaff(cafe, "BARISTA"));
        for(Supplier<MockHttpServletRequestBuilder> request:requests){
            for(String token:staff){
                fails(403, "not allowed", as(token, request.get()));
            }
            fails(401, "not signed in", as(guest, request.get()));
            fails(401, "not signed in", request.get());
        }
        fails(401, "not signed in", as(guest, json(put("/api/auth/profile"), "{\"name\":\"Guest\"}")));
        assertEquals(0, jdbcTemplate.queryForObject("select count(*) from app_users where email=?", Long.class, email));
        ok(as(cafe.token(), get("/api/auth/me")));
    }
    @Test
    void ownerAccess_givesTheOwnerANewPassword(CapturedOutput output) throws Exception{
        TestCafe cafe=newCafe();
        TestCafe other=newCafe();
        // A second admin is not the owner.
        String partner=newStaff(cafe, "ADMIN");
        String body=ok(ownerAccess(cafe.id(), "{\"ownerName\":\"Ignored\",\"email\":\""+unique("ignored")+"@cafe.test\"}"));
        String password=read(body, "$.password");
        assertEquals(cafe.email(), read(body, "$.email"));
        assertTrue(password.matches(GENERATED));
        fails(401, "Invalid email or password", loginRequest(cafe.email(), PASSWORD));
        fails(401, "not signed in", as(cafe.token(), get("/api/auth/me")));
        mockMvc.perform(as(login(cafe.email(), password), get("/api/auth/me")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Owner"))
            .andExpect(jsonPath("$.email").value(cafe.email()))
            .andExpect(jsonPath("$.cafe.id").value(cafe.id()));
        ok(as(partner, get("/api/auth/me")));
        ok(as(other.token(), get("/api/auth/me")));
        ok(loginRequest(other.email(), PASSWORD));
        // Without a body, when every admin is switched off: the first one comes back. The password before this one is over too.
        jdbcTemplate.update("update app_users set active=? where cafe_id=?", false, cafe.id());
        String next=read(ok(ownerAccess(cafe.id(), null)), "$.password");
        fails(401, "Invalid email or password", loginRequest(cafe.email(), password));
        ok(loginRequest(cafe.email(), next));
        assertFalse(output.getAll().contains(password)||output.getAll().contains(next));
    }
    @Test
    void ownerAccess_leavesASwitchedOffAdminOff_whileAnotherOneIsActive() throws Exception{
        TestCafe cafe=newCafe();
        String second=unique("second")+"@cafe.test";
        ok(as(cafe.token(), json(post("/api/staff"), staffJson("Second", second, "ADMIN"))));
        jdbcTemplate.update("update app_users set active=? where email=?", false, cafe.email());
        assertEquals(second, read(cafeRow(cafe), "$[0].ownerEmail"));
        String body=ok(ownerAccess(cafe.id(), null));
        assertEquals(second, read(body, "$.email"));
        ok(loginRequest(second, read(body, "$.password")));
        fails(401, "Invalid email or password", loginRequest(second, PASSWORD));
        fails(401, "Invalid email or password", loginRequest(cafe.email(), PASSWORD));
        assertEquals(false, jdbcTemplate.queryForObject("select active from app_users where email=?", Boolean.class, cafe.email()));
    }
    @Test
    void ownerAccess_makesAnOwner_whenThereIsNone() throws Exception{
        TestCafe cafe=newCafe();
        TestCafe other=newCafe();
        newStaff(cafe, "CASHIER");
        jdbcTemplate.update("delete from app_users where email=?", cafe.email());
        assertEquals(false, read(cafeRow(cafe), "$[0].hasOwner"));
        String email=unique("fresh")+"@cafe.test";
        fails(400, "name is required", ownerAccess(cafe.id(), null));
        fails(400, "name is required", ownerAccess(cafe.id(), "{\"email\":\""+email+"\"}"));
        fails(400, "invalid email", ownerAccess(cafe.id(), "{\"ownerName\":\"Fresh\"}"));
        fails(409, "email already used", ownerAccess(cafe.id(), "{\"ownerName\":\"Fresh\",\"email\":\""+other.email()+"\"}"));
        assertEquals(false, read(cafeRow(cafe), "$[0].hasOwner"));
        String body=ok(ownerAccess(cafe.id(), "{\"ownerName\":\"Fresh\",\"email\":\""+email.toUpperCase()+"\"}"));
        assertEquals(email, read(body, "$.email"));
        mockMvc.perform(as(login(email, read(body, "$.password")), get("/api/auth/me")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Fresh"))
            .andExpect(jsonPath("$.role").value("ADMIN"))
            .andExpect(jsonPath("$.cafe.id").value(cafe.id()));
        String row=cafeRow(cafe);
        assertEquals(true, read(row, "$[0].hasOwner"));
        assertEquals(email, read(row, "$[0].ownerEmail"));
        jdbcTemplate.update("update app_users set active=? where email=?", false, email);
        assertEquals(false, read(cafeRow(cafe), "$[0].hasOwner"));
    }
    @Test
    void ownerAccess_refusesThePlatformCafe_andUnknownCafes() throws Exception{
        String admin=superAdmin();
        fails(400, "platform cafe has no separate owner", ownerAccess(1, "{\"ownerName\":\"X\",\"email\":\""+unique("x")+"@cafe.test\"}"));
        ok(as(admin, get("/api/auth/me")));
        fails(404, "cafe not found", ownerAccess(999999, null));
        fails(404, "cafe not found", as(admin, get("/api/admin/cafes/999999/activity")));
    }
    @Test
    void activity_countsOneCafeOnly() throws Exception{
        TestCafe cafe=newCafe();
        TestCafe other=newCafe();
        TestCafe empty=newCafe();
        LocalDate today=cafeClock.businessDate();
        Integer tea=addItem(cafe, "Tea", 10);
        Integer cake=addItem(cafe, "Cake", 50);
        Guest guest=sitAt(cafe, 1);
        Integer otherItem=addItem(other, "Juice", 1000);
        Guest otherGuest=sitAt(other, 1);
        // Today: 22.4 paid, 56 unpaid, one cancelled unpaid and one cancelled with a payment on it.
        pay(cafe, order(guest, tea, 2, "Secret guest"));
        order(guest, cake, 1, "A");
        cancel(cafe, order(guest, cake, 9, "A"));
        String paidThenCancelled=order(guest, cake, 9, "A");
        cancel(cafe, paidThenCancelled);
        Integer cancelledId=read(paidThenCancelled, "$.id");
        jdbcTemplate.update("update orders set payment_status='PAID' where id=?", cancelledId);
        // The first day of the chart, the day before it, and both sides of the 30 days.
        for(int[] old:new int[][]{{13, 1}, {14, 2}, {29, 4}, {30, 20}}){
            String order=order(guest, tea, old[1], "A");
            if(old[0]!=14){
                pay(cafe, order);
            }
            moveToDay(order, today.minusDays(old[0]));
        }
        pay(other, order(otherGuest, otherItem, 3, "B"));
        order(otherGuest, otherItem, 2, "B");
        cancel(other, order(otherGuest, otherItem, 1, "B"));
        String body=activity(cafe);
        assertEquals(today.toString(), read(body, "$.today.date"));
        assertEquals(22.4, JsonPath.<Double>read(body, "$.today.revenue"));
        assertEquals(2, JsonPath.<Integer>read(body, "$.today.orders"));
        assertEquals(56.0, JsonPath.<Double>read(body, "$.unpaidToday"));
        assertEquals(2, JsonPath.<Integer>read(body, "$.cancelledToday"));
        List<String> dates=read(body, "$.days[*].date");
        assertEquals(today.minusDays(13).datesUntil(today.plusDays(1)).map(LocalDate::toString).toList(), dates);
        assertEquals(List.of(11.2, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 22.4), read(body, "$.days[*].revenue"));
        assertEquals(List.of(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2), read(body, "$.days[*].orders"));
        assertEquals(List.of("Tea", "Cake"), read(body, "$.topItems[*].name"));
        assertEquals(List.of("صنف", "صنف"), read(body, "$.topItems[*].nameAr"));
        assertEquals(List.of(9, 1), read(body, "$.topItems[*].quantity"));
        assertFalse(body.contains("Secret guest")||body.contains("no sugar")||body.contains("01000000000"));
        // The cafe's own report says the same.
        String day=today.toString();
        String report=ok(as(cafe.token(), get("/api/reports/summary").param("from", day).param("to", day)));
        assertEquals(22.4, JsonPath.<Double>read(report, "$.revenue"));
        assertEquals(2, JsonPath.<Integer>read(report, "$.ordersCount"));
        assertEquals(56.0, JsonPath.<Double>read(report, "$.unpaidTotal"));
        assertEquals(2, JsonPath.<Integer>read(report, "$.cancelledCount"));
        String otherBody=activity(other);
        assertEquals(3360.0, JsonPath.<Double>read(otherBody, "$.today.revenue"));
        assertEquals(2, JsonPath.<Integer>read(otherBody, "$.today.orders"));
        assertEquals(2240.0, JsonPath.<Double>read(otherBody, "$.unpaidToday"));
        assertEquals(1, JsonPath.<Integer>read(otherBody, "$.cancelledToday"));
        assertEquals(List.of("Juice"), read(otherBody, "$.topItems[*].name"));
        assertEquals(List.of(5), read(otherBody, "$.topItems[*].quantity"));
        String nothing=activity(empty);
        assertEquals(0.0, JsonPath.<Double>read(nothing, "$.today.revenue"));
        assertEquals(14, JsonPath.<List<Object>>read(nothing, "$.days").size());
        assertEquals(List.of(), read(nothing, "$.topItems"));
        String row=cafeRow(cafe);
        assertEquals(2, JsonPath.<Integer>read(row, "$[0].ordersToday"));
        assertEquals(22.4, JsonPath.<Double>read(row, "$[0].revenueToday"));
        assertEquals(3360.0, JsonPath.<Double>read(cafeRow(other), "$[0].revenueToday"));
    }
    @Test
    void activity_listsFiveTopItems() throws Exception{
        TestCafe cafe=newCafe();
        Integer category=addCategory(cafe);
        Guest guest=sitAt(cafe, 1);
        for(int quantity=1;quantity<=6;quantity++){
            order(guest, addItem(cafe, category, "Item "+quantity, 10, null), quantity, "A");
        }
        assertEquals(List.of("Item 6", "Item 5", "Item 4", "Item 3", "Item 2"), read(activity(cafe), "$.topItems[*].name"));
    }
    @Test
    void overview_addsUpToday_withoutThePlatformCafe() throws Exception{
        String admin=superAdmin();
        String before=ok(as(admin, get("/api/admin/overview")));
        for(int price:new int[]{100, 200}){
            TestCafe cafe=newCafe();
            Integer item=addItem(cafe, "Tea", price);
            Guest guest=sitAt(cafe, 1);
            pay(cafe, order(guest, item, 1, "A"));
            order(guest, item, 1, "A");
            cancel(cafe, order(guest, item, 1, "A"));
            String yesterday=order(guest, item, 1, "A");
            pay(cafe, yesterday);
            moveToDay(yesterday, cafeClock.businessDate().minusDays(1));
        }
        jdbcTemplate.update("insert into orders (cafe_id,business_date,total,status,payment_status) values (1,?,5000,'DELIVERED','PAID')", cafeClock.businessDate());
        try{
            String after=ok(as(admin, get("/api/admin/overview")));
            assertEquals(4, JsonPath.<Integer>read(after, "$.ordersToday")-JsonPath.<Integer>read(before, "$.ordersToday"));
            assertEquals(336, JsonPath.<Double>read(after, "$.revenueToday")-JsonPath.<Double>read(before, "$.revenueToday"), 0.001);
        }finally{
            jdbcTemplate.update("delete from orders where cafe_id=1 and total=5000");
        }
    }
    @Test
    void profile_renamesTheCallerOnly() throws Exception{
        TestCafe cafe=newCafe();
        String cashier=newStaff(cafe, "CASHIER");
        String barista=newStaff(cafe, "BARISTA");
        mockMvc.perform(as(cashier, json(put("/api/auth/profile"), "{\"name\":\"  منى علي \",\"email\":\"x@cafe.test\",\"role\":\"ADMIN\",\"id\":1}")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("منى علي"))
            .andExpect(jsonPath("$.role").value("CASHIER"))
            .andExpect(jsonPath("$.email", not("x@cafe.test")))
            .andExpect(jsonPath("$.cafe.id").value(cafe.id()))
            .andExpect(jsonPath("$.token").doesNotExist());
        mockMvc.perform(as(cashier, get("/api/auth/me"))).andExpect(jsonPath("$.name").value("منى علي"));
        mockMvc.perform(as(barista, get("/api/auth/me"))).andExpect(jsonPath("$.name").value("BARISTA name"));
        mockMvc.perform(as(cafe.token(), get("/api/auth/me"))).andExpect(jsonPath("$.name").value("Owner"));
        assertEquals(1, jdbcTemplate.queryForObject("select count(*) from app_users where name='منى علي'", Long.class));
        ok(as(barista, json(put("/api/auth/profile"), "{\"name\":\""+"a".repeat(80)+"\"}")));
        fails(400, "name must be at most 80 characters", as(barista, json(put("/api/auth/profile"), "{\"name\":\""+"a".repeat(81)+"\"}")));
        for(String body:List.of("{}", "{\"name\":\"  \"}")){
            fails(400, "name is required", as(barista, json(put("/api/auth/profile"), body)));
        }
    }
}
