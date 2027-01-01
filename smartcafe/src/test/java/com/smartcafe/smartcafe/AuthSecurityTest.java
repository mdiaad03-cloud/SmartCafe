package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.function.Supplier;
import javax.crypto.SecretKey;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import com.jayway.jsonpath.JsonPath;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.service.CafeClock;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
public class AuthSecurityTest extends IntegrationTest {
    @Autowired
    private AppUsersRepository appUsersRepository;
    @Value("${app.jwt.secret}")
    private String secret;
    private MockHttpServletRequestBuilder login(String email,String password,String ip){
        return json(post("/api/auth/login"), "{\"email\":\""+email+"\",\"password\":\""+password+"\"}").with(request->{
            request.setRemoteAddr(ip);
            return request;
        });
    }
    private MockHttpServletRequestBuilder changePassword(String token,String current,String next){
        return as(token, json(post("/api/auth/change-password"), "{\"currentPassword\":\""+current+"\",\"newPassword\":\""+next+"\"}"));
    }
    private Integer userId(String email){
        return appUsersRepository.findByEmail(email).orElseThrow().getId();
    }
    private void assertSignedOut(String token) throws Exception{
        fails(401, "not signed in", as(token, get("/api/auth/me")));
    }
    @Test
    void signup_createsAWorkingTrialCafe() throws Exception{
        String email=unique("New.Owner")+"@Cafe.Test";
        String body=ok(json(post("/api/signup"), signupJson("Café Crème", " "+email+" ")));
        assertEquals(email.toLowerCase(), read(body, "$.email"));
        assertEquals("ADMIN", read(body, "$.role"));
        assertEquals("Owner", read(body, "$.name"));
        assertEquals("PRO", read(body, "$.cafe.plan"));
        assertEquals(true, read(body, "$.cafe.trial"));
        assertEquals(true, read(body, "$.cafe.active"));
        assertEquals("ACTIVE", read(body, "$.cafe.status"));
        assertEquals(14, JsonPath.<Integer>read(body, "$.cafe.daysLeft"));
        assertEquals(LocalDate.now(CafeClock.ZONE).plusDays(14).toString(), read(body, "$.cafe.paidUntil"));
        assertThat(read(body, "$.cafe.slug"), startsWith("cafe-creme"));
        String token=read(body, "$.token");
        mockMvc.perform(as(token, get("/api/tables"))).andExpect(jsonPath("$[*].number", contains(1, 2, 3, 4))).andExpect(jsonPath("$[*].seats", contains(4, 4, 4, 4)));
        mockMvc.perform(as(token, get("/api/item/getAllCategories"))).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(as(token, get("/api/auth/me")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.token").doesNotExist())
            .andExpect(jsonPath("$.email").value(email.toLowerCase()))
            .andExpect(jsonPath("$.cafe.id").value((Integer)read(body, "$.cafe.id")));
        // A staff token alone is enough to read the own cafe.
        mockMvc.perform(as(token, get("/api/cafe"))).andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Café Crème"));
        ok(login(email.toUpperCase(), PASSWORD, "10.0.0.1"));
    }
    private static <T> void assertThat(T value,org.hamcrest.Matcher<? super T> matcher){
        org.hamcrest.MatcherAssert.assertThat(value, matcher);
    }
    @Test
    void signup_givesEveryCafeItsOwnSlug_alsoInArabic() throws Exception{
        String first=read(ok(json(post("/api/signup"), signupJson("Same Name", unique("slug")+"@cafe.test"))), "$.cafe.slug");
        String second=read(ok(json(post("/api/signup"), signupJson("Same Name", unique("slug")+"@cafe.test"))), "$.cafe.slug");
        assertEquals("same-name", first);
        assertTrue(second.matches("same-name-[0-9a-f]{6}"), second);
        String arabic=ok(json(post("/api/signup"), signupJson("قهوة البلد", unique("slug")+"@cafe.test")));
        assertTrue(JsonPath.<String>read(arabic, "$.cafe.slug").matches("cafe(-[0-9a-f]{6})?"), arabic);
        assertEquals("قهوة البلد", read(arabic, "$.cafe.nameAr"));
    }
    @Test
    void signup_validation_honeypot_andDuplicates() throws Exception{
        long users=appUsersRepository.count();
        long cafes=cafeRepository.count();
        String good=signupJson("My Cafe", unique("valid")+"@cafe.test");
        fails(400, "invalid request", json(post("/api/signup"), good.replace("\"website\":\"\"", "\"website\":\"http://spam.test\"")));
        fails(400, "cafe name is required", json(post("/api/signup"), good.replace("My Cafe", " ")));
        fails(400, "cafe name must be at most 80 characters", json(post("/api/signup"), good.replace("My Cafe", "x".repeat(81))));
        fails(400, "name is required", json(post("/api/signup"), good.replace("Owner", "")));
        fails(400, "invalid phone number", json(post("/api/signup"), good.replace("01000000000", "12")));
        for(String email:List.of("", "nobody", "a@b", "a b@cafe.test", "<x>@cafe.test", "a@cafe..test", "x".repeat(250)+"@cafe.test")){
            fails(400, "invalid email", json(post("/api/signup"), good.replaceAll("valid\\d+@cafe.test", email)));
        }
        for(String password:List.of("", "1234567", "x".repeat(73), "ش".repeat(40))){
            fails(400, "password must be 8 to 72 characters", json(post("/api/signup"), good.replace(PASSWORD, password)));
        }
        fails(400, "invalid request", json(post("/api/signup"), "[]"));
        assertEquals(users, appUsersRepository.count());
        assertEquals(cafes, cafeRepository.count());
        ok(json(post("/api/signup"), good));
        fails(409, "email already used", json(post("/api/signup"), good));
        fails(409, "email already used", json(post("/api/signup"), good.replace("valid", "VALID")));
        assertEquals(cafes+1, cafeRepository.count());
    }
    @Test
    void signup_canNotBecomePlatformOwner() throws Exception{
        fails(409, "email already used", json(post("/api/signup"), signupJson("Evil", "owner@platform.test")));
        String body=ok(json(post("/api/signup"), signupJson("Evil", unique("evil")+"@cafe.test").replace("{", "{\"role\":\"SUPER_ADMIN\",\"accessRole\":\"SUPER_ADMIN\",\"cafeId\":1,\"plan\":\"PRO\",")));
        assertEquals("ADMIN", read(body, "$.role"));
        assertNotEquals(1, JsonPath.<Integer>read(body, "$.cafe.id"));
    }
    @Test
    void login_givesOneAnswerForEveryFailure() throws Exception{
        TestCafe cafe=newCafe();
        for(String body:List.of("{\"email\":\""+cafe.email()+"\",\"password\":\"wrong-password\"}", "{\"email\":\"nobody@cafe.test\",\"password\":\""+PASSWORD+"\"}", "{\"email\":\""+cafe.email()+"\"}", "{\"password\":\"x\"}", "{}")){
            fails(401, "Invalid email or password", json(post("/api/auth/login"), body));
        }
        fails(400, "invalid request", json(post("/api/auth/login"), "{"));
    }
    @Test
    void changePassword_killsOlderTokens() throws Exception{
        TestCafe cafe=newCafe();
        String otherDevice=login(cafe.email(), PASSWORD);
        // 400 and not 401: a 401 would sign the user out.
        fails(400, "current password is wrong", changePassword(cafe.token(), "wrong-password", "new-password"));
        fails(400, "password must be 8 to 72 characters", changePassword(cafe.token(), PASSWORD, "short"));
        ok(as(otherDevice, get("/api/auth/me")));
        String body=ok(changePassword(cafe.token(), PASSWORD, "new-password"));
        assertSignedOut(cafe.token());
        assertSignedOut(otherDevice);
        ok(as((String)read(body, "$.token"), get("/api/auth/me")));
        fails(401, "Invalid email or password", login(cafe.email(), PASSWORD, "10.0.0.1"));
        ok(login(cafe.email(), "new-password", "10.0.0.1"));
    }
    @Test
    void deactivation_reset_andRoleChange_workAtOnce() throws Exception{
        TestCafe cafe=newCafe();
        String email=unique("barista")+"@cafe.test";
        Integer id=read(ok(as(cafe.token(), json(post("/api/staff"), staffJson("Ali", email, "BARISTA")))), "$.id");
        String token=login(email, PASSWORD);
        String edit="{\"name\":\"Ali\",\"role\":\"%s\",\"active\":%s%s}";
        fails(403, "not allowed", as(token, get("/api/bookings")));
        ok(as(cafe.token(), json(put("/api/staff/"+id), edit.formatted("CASHIER", true, ""))));
        ok(as(token, get("/api/bookings")));
        ok(as(cafe.token(), json(put("/api/staff/"+id), edit.formatted("BARISTA", true, ""))));
        fails(403, "not allowed", as(token, get("/api/bookings")));
        ok(as(cafe.token(), json(put("/api/staff/"+id), edit.formatted("BARISTA", true, ",\"password\":\"reset-password\""))));
        assertSignedOut(token);
        fails(401, "Invalid email or password", login(email, PASSWORD, "10.0.0.1"));
        token=login(email, "reset-password");
        ok(as(cafe.token(), json(put("/api/staff/"+id), edit.formatted("BARISTA", false, ""))));
        assertSignedOut(token);
        fails(401, "Invalid email or password", login(email, "reset-password", "10.0.0.1"));
        // Coming back does not bring the old token back.
        ok(as(cafe.token(), json(put("/api/staff/"+id), edit.formatted("BARISTA", true, ""))));
        assertSignedOut(token);
        ok(as(login(email, "reset-password"), get("/api/auth/me")));
    }
    @Test
    void forgedExpiredAndOldTokens_areRefused() throws Exception{
        TestCafe cafe=newCafe();
        String id=String.valueOf(userId(cafe.email()));
        SecretKey key=Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        SecretKey otherKey=Keys.hmacShaKeyFor("another-secret-another-secret-another!".getBytes(StandardCharsets.UTF_8));
        Date later=new Date(System.currentTimeMillis()+60000);
        Date earlier=new Date(System.currentTimeMillis()-60000);
        ok(as(Jwts.builder().subject(id).claim("ver", 0).expiration(later).signWith(key).compact(), get("/api/auth/me")));
        Base64.Encoder base64=Base64.getUrlEncoder().withoutPadding();
        String payload=base64.encodeToString(("{\"sub\":\""+id+"\",\"ver\":0,\"exp\":"+later.getTime()/1000+"}").getBytes(StandardCharsets.UTF_8));
        String none=base64.encodeToString("{\"alg\":\"none\"}".getBytes(StandardCharsets.UTF_8))+"."+payload+".";
        String[] parts=cafe.token().split("\\.");
        List<String> bad=List.of(none, none+parts[2], parts[0]+"."+payload+"."+parts[2], parts[0]+"."+parts[1]+".",
            Jwts.builder().subject(id).claim("ver", 0).expiration(later).signWith(otherKey).compact(),
            Jwts.builder().subject(id).claim("ver", 0).expiration(earlier).signWith(key).compact(),
            Jwts.builder().subject(id).claim("ver", 0).signWith(key).compact(),
            Jwts.builder().subject(id).claim("ver", 1).expiration(later).signWith(key).compact(),
            Jwts.builder().subject("999999999").claim("ver", 0).expiration(later).signWith(key).compact(),
            // The shape of tokens before the upgrade: the email as subject and the role inside.
            Jwts.builder().subject(cafe.email()).claim("role", "ADMIN").expiration(later).signWith(key).compact(),
            "x", "..", " ");
        for(String token:bad){
            assertSignedOut(token);
            fails(401, "not signed in", as(token, get("/api/admin/overview")));
        }
        // A role inside a good token means nothing.
        fails(403, "not allowed", as(Jwts.builder().subject(id).claim("ver", 0).claim("role", "SUPER_ADMIN").expiration(later).signWith(key).compact(), get("/api/admin/overview")));
    }
    private void blockedAfter(int allowed,Supplier<MockHttpServletRequestBuilder> request) throws Exception{
        rateLimiter.clear();
        for(int i=0;i<allowed;i++){
            int status=mockMvc.perform(request.get()).andReturn().getResponse().getStatus();
            assertNotEquals(429, status, "call "+(i+1));
        }
        fails(429, "too many requests", request.get());
    }
    @Test
    void rateLimits_stopEveryLimitedEndpoint() throws Exception{
        TestCafe cafe=newCafe();
        String qr=qrToken(cafe, 1);
        Guest guest=sitAt(cafe, 1);
        clock.set(LocalDateTime.now(CafeClock.ZONE));
        rateLimits.setEnabled(true);
        blockedAfter(10, ()->login("nobody"+uuid()+"@cafe.test", "x", "10.0.0.1"));
        blockedAfter(5, ()->json(post("/api/signup"), "{}"));
        blockedAfter(60, ()->post("/api/session/start/"+qr));
        blockedAfter(10, ()->json(post("/api/bookings"), "{}").header("X-Cafe", cafe.slug()));
        blockedAfter(20, ()->as(guest, json(post("/api/service-requests"), "{\"type\":\"WAITER\"}")));
        blockedAfter(30, ()->as(guest, post("/api/orders")));
        rateLimiter.clear();
        for(int i=0;i<31;i++){
            mockMvc.perform(as(cafe.token(), multipart("/api/item/uploadImage").file(new MockMultipartFile("file", new byte[0])))).andExpect(status().is(i<30?400:429));
        }
        // Staff who write down phone bookings are not stopped by the guests' limit.
        for(int i=0;i<12;i++){
            mockMvc.perform(as(cafe.token(), json(post("/api/bookings"), "{}"))).andExpect(status().isBadRequest());
        }
    }
    @Test
    void rateLimits_countPerAddress_andRefill() throws Exception{
        clock.set(LocalDateTime.now(CafeClock.ZONE));
        rateLimits.setEnabled(true);
        Supplier<String> email=()->"nobody"+uuid()+"@cafe.test";
        for(int i=0;i<10;i++){
            fails(401, "Invalid email or password", login(email.get(), "x", "10.0.0.1"));
        }
        fails(429, "too many requests", login(email.get(), "x", "10.0.0.1"));
        fails(401, "Invalid email or password", login(email.get(), "x", "10.0.0.2"));
        clock.set(LocalDateTime.ofInstant(clock.instant(), CafeClock.ZONE).plus(Duration.ofSeconds(61)));
        fails(401, "Invalid email or password", login(email.get(), "x", "10.0.0.1"));
    }
    @Test
    void strangersGuesses_doNotLockTheOwnerOut() throws Exception{
        TestCafe cafe=newCafe();
        rateLimits.setEnabled(true);
        LocalDateTime start=LocalDateTime.now(CafeClock.ZONE);
        int blocked=0;
        // One address tries all through the evening, ten times a minute.
        for(int i=0;i<300;i++){
            clock.set(start.plusSeconds(6L*i));
            int status=mockMvc.perform(login(cafe.email(), "guess"+i, "66.6.6.6")).andReturn().getResponse().getStatus();
            assertTrue(status==401||status==429);
            blocked+=status==429?1:0;
            if(i%50==49){
                ok(login(cafe.email(), PASSWORD, "10.0.0.1"));
            }
        }
        assertTrue(blocked>250, "only "+blocked+" guesses were blocked");
        fails(429, "too many requests", login(cafe.email(), PASSWORD, "66.6.6.6"));
        ok(login(cafe.email(), PASSWORD, "10.0.0.1"));
    }
    @Test
    void guessesFromManyAddresses_areLimitedTogether() throws Exception{
        TestCafe cafe=newCafe();
        TestCafe other=newCafe();
        clock.set(LocalDateTime.now(CafeClock.ZONE));
        rateLimits.setEnabled(true);
        for(int i=0;i<60;i++){
            fails(401, "Invalid email or password", login(cafe.email(), "guess"+i, "66.6.6."+i));
        }
        fails(429, "too many requests", login(cafe.email(), "guess", "66.6.7.1"));
        fails(429, "too many requests", login(" "+cafe.email().toUpperCase(), "guess", "66.6.7.2"));
        ok(login(other.email(), PASSWORD, "66.6.7.3"));
    }
    @Test
    void changePassword_guessesAreLimited_perAddress() throws Exception{
        TestCafe cafe=newCafe();
        clock.set(LocalDateTime.now(CafeClock.ZONE));
        rateLimits.setEnabled(true);
        for(int i=0;i<10;i++){
            fails(400, "current password is wrong", changePassword(cafe.token(), "guess"+i, "new-password"));
        }
        fails(429, "too many requests", changePassword(cafe.token(), PASSWORD, "new-password"));
        ok(changePassword(cafe.token(), PASSWORD, "new-password").with(request->{
            request.setRemoteAddr("10.0.0.9");
            return request;
        }));
    }
    @Test
    void goodSignIns_areNotLimitedPerEmail() throws Exception{
        TestCafe cafe=newCafe();
        clock.set(LocalDateTime.now(CafeClock.ZONE));
        rateLimits.setEnabled(true);
        rateLimits.getLimits().get(com.smartcafe.smartcafe.config.RateLimit.LOGIN).setCount(100);
        try{
            for(int i=0;i<20;i++){
                ok(login(cafe.email(), PASSWORD, "10.0.0.1"));
            }
        }finally{
            rateLimits.getLimits().get(com.smartcafe.smartcafe.config.RateLimit.LOGIN).setCount(10);
        }
    }
    @Test
    void cors_allowsOnlyWhatTheSiteUses() throws Exception{
        mockMvc.perform(options("/api/orders").header("Origin", "http://localhost:5173").header("Access-Control-Request-Method", "POST").header("Access-Control-Request-Headers", "Authorization, Content-Type, X-Session-Token, X-Cafe"))
            .andExpect(status().isOk())
            .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"))
            .andExpect(header().string("Access-Control-Max-Age", "3600"));
        mockMvc.perform(options("/api/orders").header("Origin", "http://localhost:5173").header("Access-Control-Request-Method", "PATCH")).andExpect(status().isForbidden());
        mockMvc.perform(options("/api/orders").header("Origin", "https://evil.test").header("Access-Control-Request-Method", "POST")).andExpect(status().isForbidden());
        // Errors carry the CORS header too, or the browser hides them from the site.
        mockMvc.perform(get("/api/orders").header("Origin", "http://localhost:5173")).andExpect(status().isUnauthorized()).andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
    }
    @Test
    void wrongRequests_haveCleanErrors() throws Exception{
        fails(415, "invalid request", post("/api/auth/login").contentType(MediaType.TEXT_PLAIN).content("x"));
        fails(404, "not found", get("/"));
        TestCafe cafe=newCafe();
        fails(400, "invalid request", as(cafe.token(), put("/api/session/end/abc")));
        fails(400, "invalid request", as(cafe.token(), put("/api/session/end/1").param("force", "maybe")));
        fails(400, "invalid request", as(cafe.token(), get("/api/reports/summary")));
        fails(400, "invalid request", as(cafe.token(), multipart("/api/item/uploadImage")));
    }
}
