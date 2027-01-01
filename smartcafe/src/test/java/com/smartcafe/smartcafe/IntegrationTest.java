package com.smartcafe.smartcafe;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import com.jayway.jsonpath.JsonPath;
import com.smartcafe.smartcafe.config.RateLimitProperties;
import com.smartcafe.smartcafe.config.RateLimiter;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.repository.CafeRepository;
import com.smartcafe.smartcafe.service.CafeClock;
import com.smartcafe.smartcafe.tenant.TenantContext;
import jakarta.servlet.Filter;
// One Spring context with the real security filters, shared by all integration tests.
// Tests make their own cafes through the API, so they do not see each other's data.
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(IntegrationTest.ClockConfig.class)
public abstract class IntegrationTest {
    protected static final String SESSION="X-Session-Token";
    protected static final String PASSWORD="test-password";
    private static final AtomicInteger COUNTER=new AtomicInteger();
    public static class TestClock extends Clock {
        private volatile Instant fixed;
        public void set(LocalDateTime cairo){
            fixed=cairo.atZone(CafeClock.ZONE).toInstant();
        }
        void reset(){
            fixed=null;
        }
        @Override
        public Instant instant(){
            return fixed!=null?fixed:Instant.now();
        }
        @Override
        public ZoneId getZone(){
            return ZoneOffset.UTC;
        }
        @Override
        public Clock withZone(ZoneId zone){
            return Clock.fixed(instant(), zone);
        }
    }
    @TestConfiguration
    static class ClockConfig {
        @Bean
        @Primary
        TestClock testClock(){
            return new TestClock();
        }
    }
    // A cafe as its owner sees it after sign-up.
    public record TestCafe(Integer id,String slug,String email,String token){}
    // A guest sitting at a table.
    public record Guest(Integer sessionId,Integer tableId,int tableNumber,String token){}
    @Autowired
    protected WebApplicationContext webApplicationContext;
    @Autowired
    protected Filter springSecurityFilterChain;
    @Autowired
    protected TestClock clock;
    @Autowired
    protected CafeRepository cafeRepository;
    @Autowired
    protected RateLimitProperties rateLimits;
    @Autowired
    protected RateLimiter rateLimiter;
    protected MockMvc mockMvc;
    @BeforeEach
    void setupMockMvc(){
        mockMvc=MockMvcBuilders.webAppContextSetup(webApplicationContext).addFilters(springSecurityFilterChain).build();
    }
    @AfterEach
    void resetSharedState(){
        clock.reset();
        rateLimits.setEnabled(false);
        rateLimiter.clear();
        assertEquals(TenantContext.NONE, TenantContext.get(), "a request left its cafe on the thread");
    }
    protected static String unique(String prefix){
        return prefix+COUNTER.incrementAndGet();
    }
    protected <T> T inCafe(Integer cafeId,Supplier<T> work){
        return TenantContext.call(cafeId, work);
    }
    protected static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request,String body){
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }
    protected static <T extends AbstractMockHttpServletRequestBuilder<T>> T as(String token,T request){
        return request.header("Authorization", "Bearer "+token);
    }
    protected static MockHttpServletRequestBuilder as(Guest guest,MockHttpServletRequestBuilder request){
        return request.header(SESSION, guest.token());
    }
    protected String ok(RequestBuilder request) throws Exception{
        return mockMvc.perform(request).andExpect(status().isOk()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    }
    protected void fails(int status,String error,RequestBuilder request) throws Exception{
        mockMvc.perform(request).andExpect(status().is(status)).andExpect(jsonPath("$.error").value(error));
    }
    protected static <T> T read(String json,String path){
        return JsonPath.read(json, path);
    }
    protected static String signupJson(String cafeName,String email){
        return "{\"cafeName\":\""+cafeName+"\",\"ownerName\":\"Owner\",\"phone\":\"01000000000\",\"email\":\""+email+"\",\"password\":\""+PASSWORD+"\",\"website\":\"\"}";
    }
    protected TestCafe newCafe() throws Exception{
        String email=unique("owner")+"@cafe.test";
        String body=ok(json(post("/api/signup"), signupJson(unique("Cafe "), email)));
        return new TestCafe(read(body, "$.cafe.id"), read(body, "$.cafe.slug"), email, read(body, "$.token"));
    }
    protected String login(String email,String password) throws Exception{
        return read(ok(json(post("/api/auth/login"), "{\"email\":\""+email+"\",\"password\":\""+password+"\"}")), "$.token");
    }
    protected String superAdmin() throws Exception{
        return login("owner@platform.test", "platform-owner-test");
    }
    protected String staffJson(String name,String email,String role){
        return "{\"name\":\""+name+"\",\"email\":\""+email+"\",\"password\":\""+PASSWORD+"\",\"role\":\""+role+"\"}";
    }
    // Returns the token of a new staff member.
    protected String newStaff(TestCafe cafe,String role) throws Exception{
        String email=unique("staff")+"@cafe.test";
        ok(as(cafe.token(), json(post("/api/staff"), staffJson(role+" name", email, role))));
        return login(email, PASSWORD);
    }
    protected void changeCafe(Integer id,java.util.function.Consumer<Cafe> change){
        Cafe cafe=cafeRepository.findById(id).orElseThrow();
        change.accept(cafe);
        cafeRepository.save(cafe);
    }
    protected void endSubscription(TestCafe cafe){
        changeCafe(cafe.id(), c->c.setPaidUntil(LocalDate.now(CafeClock.ZONE).minusDays(10)));
    }
    protected Integer addCategory(TestCafe cafe) throws Exception{
        return read(ok(as(cafe.token(), json(post("/api/category/addCategory"), "{\"name\":\""+unique("Category ")+"\",\"nameAr\":\"قسم\"}"))), "$.id");
    }
    protected static String itemJson(String name,double price,Integer categoryId,String options){
        return "{\"name\":\""+name+"\",\"nameAr\":\"صنف\",\"price\":"+price+",\"image\":null,\"available\":true,\"category\":{\"id\":"+categoryId+"}"+(options==null?"":",\"options\":"+options)+"}";
    }
    protected Integer addItem(TestCafe cafe,Integer categoryId,String name,double price,String options) throws Exception{
        return read(ok(as(cafe.token(), json(post("/api/item/addnewItem"), itemJson(name, price, categoryId, options)))), "$.id");
    }
    protected Integer addItem(TestCafe cafe,String name,double price) throws Exception{
        return addItem(cafe, addCategory(cafe), name, price, null);
    }
    protected String qrToken(TestCafe cafe,int tableNumber) throws Exception{
        List<String> tokens=read(ok(as(cafe.token(), get("/api/tables/qr-codes"))), "$[?(@.number=="+tableNumber+")].qrToken");
        return tokens.get(0);
    }
    protected Guest sitAt(TestCafe cafe,int tableNumber) throws Exception{
        String session=ok(post("/api/session/start/"+qrToken(cafe, tableNumber)));
        return new Guest(read(session, "$.id"), read(session, "$.tableId"), read(session, "$.tableNumber"), read(session, "$.sessionToken"));
    }
    protected static String cartJson(Integer itemId,int quantity,String addedBy,String... choiceIds){
        return "{\"menuItemId\":"+itemId+",\"quantity\":"+quantity+",\"note\":\"no sugar\",\"addedBy\":\""+addedBy+"\",\"choiceIds\":["+(choiceIds.length==0?"":"\""+String.join("\",\"", choiceIds)+"\"")+"]}";
    }
    protected static MockHttpServletRequestBuilder addToCart(Guest guest,Integer itemId,int quantity,String addedBy,String... choiceIds){
        return as(guest, json(post("/api/cart/items"), cartJson(itemId, quantity, addedBy, choiceIds)));
    }
    protected String order(Guest guest,Integer itemId,int quantity,String addedBy) throws Exception{
        ok(addToCart(guest, itemId, quantity, addedBy));
        return ok(as(guest, post("/api/orders")));
    }
    protected static String bookingJson(Integer tableId,LocalDate date,String start,String end,int partySize){
        return "{\"customerName\":\"Sara\",\"phone\":\"01011112222\",\"bookingDate\":\""+date+"\",\"startTime\":\""+start+"\",\"endTime\":\""+end+"\",\"partySize\":"+partySize+",\"cafeTable\":{\"id\":"+tableId+"}}";
    }
    protected static LocalDate tomorrow(){
        return LocalDate.now(CafeClock.ZONE).plusDays(1);
    }
    protected static String uuid(){
        return UUID.randomUUID().toString();
    }
}
