package com.smartcafe.smartcafe.config;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import com.smartcafe.smartcafe.IntegrationTest;
import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.service.CafeClock;
// Deletes every user, so it has a database (and with it a Spring context) of its own.
@TestPropertySource(properties="spring.datasource.url=jdbc:h2:mem:admin-seeder;DB_CLOSE_DELAY=-1")
@ExtendWith(OutputCaptureExtension.class)
public class AdminSeederTest extends IntegrationTest {
    private static final String OLD_OWNER="admin@smartcafe.com";
    private static final String NEW_OWNER="new-owner@platform.test";
    private static final String NEW_PASSWORD="new-owner-test-password";
    private static final LocalDateTime IN_TIME=LocalDateTime.of(2027, 1, 2, 12, 0);
    private static final List<String> OTHER_TABLES=List.of("cafe","cafe_table","category","menu_item","table_session","cart_item","orders","order_item","booking","service_request","subscription_payment");
    @Autowired
    private AppUsersRepository appUsersRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;
    @Autowired
    private PlatformTransactionManager transactionManager;
    @Autowired
    private JdbcTemplate jdbcTemplate;
    @BeforeEach
    void startWithoutUsers(){
        appUsersRepository.deleteAllInBatch();
    }
    private void seed(String email,String password,LocalDateTime cairo,PasswordEncoder encoder){
        CafeClock fixed=new CafeClock(Clock.fixed(cairo.atZone(CafeClock.ZONE).toInstant(), ZoneOffset.UTC));
        MockEnvironment environment=new MockEnvironment().withProperty("app.admin.email", email).withProperty("app.admin.password", password);
        new AdminSeeder(appUsersRepository, encoder, environment, transactionManager, fixed).run();
    }
    private void seed(String email,String password,LocalDateTime cairo){
        seed(email, password, cairo, passwordEncoder);
    }
    private void seed(){
        seed(NEW_OWNER, NEW_PASSWORD, IN_TIME);
    }
    private AppUsers addUser(String email,String accessRole){
        AppUsers user=new AppUsers();
        user.setName("Admin");
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(PASSWORD));
        user.changeAccessRole(accessRole);
        user.setCafeId(Cafe.FIRST_ID);
        user.setActive(true);
        user.setTokenVersion(0);
        return appUsersRepository.save(user);
    }
    private List<Map<String,Object>> users(){
        return jdbcTemplate.queryForList("select * from app_users order by id");
    }
    private Map<String,List<Map<String,Object>>> otherRows(){
        Map<String,List<Map<String,Object>>> rows=new TreeMap<>();
        for(String table:OTHER_TABLES){
            rows.put(table, jdbcTemplate.queryForList("select * from "+table+" order by id"));
        }
        return rows;
    }
    private AppUsers onlyUser(){
        List<AppUsers> users=appUsersRepository.findAll();
        assertEquals(1, users.size());
        return users.get(0);
    }
    private void assertNewOwner(AppUsers owner){
        assertEquals(NEW_OWNER, owner.getEmail());
        assertEquals("SUPER_ADMIN", owner.getAccessRole());
        assertEquals(Cafe.FIRST_ID, owner.getCafeId());
        assertEquals(0, owner.getTokenVersion());
        assertTrue(owner.isUsable());
        assertTrue(passwordEncoder.matches(NEW_PASSWORD, owner.getPassword()));
    }
    @Test
    void everyAccount_isReplaced_andNothingElseChanges(CapturedOutput output) throws Exception{
        addUser(OLD_OWNER, "SUPER_ADMIN");
        TestCafe cafe=newCafe();
        TestCafe other=newCafe();
        String cashier=newStaff(cafe, "CASHIER");
        String barista=newStaff(cafe, "BARISTA");
        Integer itemId=addItem(cafe, "Tea", 10);
        Guest guest=sitAt(cafe, 1);
        order(guest, itemId, 2, "Sara");
        ok(addToCart(guest, itemId, 1, "Sara"));
        ok(as(guest, json(post("/api/service-requests"), "{\"type\":\"WAITER\"}")));
        ok(json(post("/api/bookings"), bookingJson(guest.tableId(), tomorrow(), "18:00", "20:00", 2)).header("X-Cafe", cafe.slug()));
        String oldOwner=login(OLD_OWNER, PASSWORD);
        ok(as(oldOwner, json(post("/api/admin/cafes/"+cafe.id()+"/payments"), "{\"months\":1,\"amount\":599,\"method\":\"INSTAPAY\",\"note\":\"\"}")));
        assertEquals(5, appUsersRepository.count());
        Map<String,List<Map<String,Object>>> before=otherRows();
        before.forEach((table,rows)->assertFalse(rows.isEmpty(), table));
        seed(" New-Owner@Platform.test ", NEW_PASSWORD, IN_TIME);
        assertNewOwner(onlyUser());
        assertEquals(before, otherRows());
        assertTrue(output.getAll().contains("Replaced 5 login accounts with the new platform owner"));
        assertFalse(output.getAll().toLowerCase().contains(NEW_OWNER));
        assertFalse(output.getAll().contains(NEW_PASSWORD));
        // Tokens from before are worth nothing, and the guest at the table notices nothing.
        for(String token:List.of(oldOwner, cafe.token(), other.token(), cashier, barista)){
            fails(401, "not signed in", as(token, get("/api/orders")));
        }
        ok(get("/api/session/bill").header(SESSION, guest.token()));
        ok(as(login(NEW_OWNER, NEW_PASSWORD), get("/api/admin/overview")));
    }
    @Test
    void secondRun_changesNothing() throws Exception{
        addUser(OLD_OWNER, "SUPER_ADMIN");
        seed();
        List<Map<String,Object>> after=users();
        seed();
        assertEquals(after, users());
        newStaff(newCafe(), "CASHIER");
        after=users();
        assertEquals(3, after.size());
        seed();
        assertEquals(after, users());
    }
    @Test
    void accountSignedUpWithTheNewEmail_isNotPromoted(){
        addUser(OLD_OWNER, "SUPER_ADMIN");
        AppUsers stranger=addUser(NEW_OWNER, "ADMIN");
        seed();
        AppUsers owner=onlyUser();
        assertNewOwner(owner);
        assertNotEquals(stranger.getId(), owner.getId());
        assertFalse(passwordEncoder.matches(PASSWORD, owner.getPassword()));
    }
    @Test
    void badPasswordOrEmptyEmail_changesNothing(CapturedOutput output){
        addUser(OLD_OWNER, "SUPER_ADMIN");
        addUser("helper@cafe.test", "BARISTA");
        List<Map<String,Object>> before=users();
        // 37 Arabic letters are 74 bytes.
        for(String password:List.of("", " ".repeat(10), "short-7", "x".repeat(73), "س".repeat(37))){
            seed(NEW_OWNER, password, IN_TIME);
            assertEquals(before, users(), password);
        }
        seed(" ", NEW_PASSWORD, IN_TIME);
        assertEquals(before, users());
        assertTrue(output.getAll().contains("The login accounts were not replaced"));
        for(String secret:List.of(NEW_OWNER, NEW_PASSWORD, "short-7", "x".repeat(73))){
            assertFalse(output.getAll().contains(secret), secret);
        }
    }
    @Test
    void passwordsAtTheLimits_areAccepted(){
        for(String password:List.of("x".repeat(8), "x".repeat(72), "س".repeat(36))){
            appUsersRepository.deleteAllInBatch();
            addUser(OLD_OWNER, "SUPER_ADMIN");
            seed(NEW_OWNER, password, IN_TIME);
            assertTrue(passwordEncoder.matches(password, onlyUser().getPassword()));
        }
    }
    @Test
    void oldOwnerStillConfigured_changesNothing(){
        addUser(OLD_OWNER, "SUPER_ADMIN");
        addUser("helper@cafe.test", "BARISTA");
        List<Map<String,Object>> before=users();
        seed(" Admin@SmartCafe.com", NEW_PASSWORD, IN_TIME);
        assertEquals(before, users());
    }
    @Test
    void lastDay_stillReplaces_andTheNextDayOnlySeeds(){
        addUser(OLD_OWNER, "SUPER_ADMIN");
        addUser("helper@cafe.test", "BARISTA");
        List<Map<String,Object>> before=users();
        LocalDateTime tooLate=LocalDateTime.of(2027, 1, 6, 0, 0);
        seed(NEW_OWNER, "", tooLate);
        assertEquals(before, users());
        seed(NEW_OWNER, NEW_PASSWORD, tooLate);
        List<Map<String,Object>> after=users();
        assertEquals(3, after.size());
        assertEquals(before, after.subList(0, 2));
        assertNewOwner(appUsersRepository.findByEmail(NEW_OWNER).orElseThrow());
        appUsersRepository.deleteAllInBatch();
        addUser(OLD_OWNER, "SUPER_ADMIN");
        seed(NEW_OWNER, NEW_PASSWORD, tooLate.minusMinutes(1));
        assertNewOwner(onlyUser());
    }
    @Test
    void oldEmailWithoutThePlatformRole_changesNothing(){
        addUser(OLD_OWNER, "ADMIN");
        addUser(NEW_OWNER, "ADMIN");
        List<Map<String,Object>> before=users();
        seed();
        assertEquals(before, users());
    }
    @Test
    void failureWhileCreatingTheOwner_keepsEveryAccount(){
        addUser(OLD_OWNER, "SUPER_ADMIN");
        addUser("helper@cafe.test", "BARISTA");
        List<Map<String,Object>> before=users();
        List<Long> usersAtFailure=new ArrayList<>();
        PasswordEncoder broken=new PasswordEncoder(){
            @Override
            public String encode(CharSequence password){
                usersAtFailure.add(appUsersRepository.count());
                throw new IllegalStateException("broken encoder");
            }
            @Override
            public boolean matches(CharSequence password,String encoded){
                return false;
            }
        };
        assertThrows(IllegalStateException.class, ()->seed(NEW_OWNER, NEW_PASSWORD, IN_TIME, broken));
        // The accounts were already gone inside the transaction, so it is the rollback that brings them back.
        assertEquals(List.of(0L), usersAtFailure);
        assertEquals(before, users());
    }
}
