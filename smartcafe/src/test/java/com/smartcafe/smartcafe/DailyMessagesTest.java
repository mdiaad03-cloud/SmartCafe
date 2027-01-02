package com.smartcafe.smartcafe;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import com.smartcafe.smartcafe.config.UltraMsgProperties;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.service.CafeClock;
import com.smartcafe.smartcafe.service.CafeService;
import com.smartcafe.smartcafe.service.DailyMessages;
import com.smartcafe.smartcafe.service.ReportService;
import com.sun.net.httpserver.HttpServer;
public class DailyMessagesTest extends IntegrationTest {
    private static final LocalDate DAY=LocalDate.of(2027, 7, 10);
    private record Sent(String uri,Map<String,String> form){}
    private static final List<Sent> SENT=new CopyOnWriteArrayList<>();
    private static final List<Integer> ANSWERS=new CopyOnWriteArrayList<>();
    private static HttpServer server;
    @Autowired
    private DailyMessages messages;
    @Autowired
    private CafeService cafeService;
    @Autowired
    private ReportService reportService;
    @Autowired
    private CafeClock cafeClock;
    @DynamicPropertySource
    static void ultramsg(DynamicPropertyRegistry registry) throws IOException{
        server=HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange->{
            Map<String,String> form=new HashMap<>();
            for(String pair:new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8).split("&")){
                String[] parts=pair.split("=", 2);
                form.put(parts[0], URLDecoder.decode(parts[1], StandardCharsets.UTF_8));
            }
            SENT.add(new Sent(exchange.getRequestURI().toString(), form));
            byte[] body="{\"sent\":\"true\"}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(ANSWERS.isEmpty()?200:ANSWERS.remove(0), body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
        registry.add("app.ultramsg.instance", ()->"instance7");
        registry.add("app.ultramsg.token", ()->"secret-token");
        registry.add("app.ultramsg.url", ()->"http://127.0.0.1:"+server.getAddress().getPort());
        // Its own database: this context must not rebuild the tables of the shared one.
        registry.add("spring.datasource.url", ()->"jdbc:h2:mem:messages;DB_CLOSE_DELAY=-1");
    }
    @AfterAll
    static void stopServer(){
        server.stop(0);
    }
    @BeforeEach
    void forgetOtherCafes(){
        for(Cafe cafe:cafeRepository.findAll()){
            cafe.setWhatsapp(null);
            cafeRepository.save(cafe);
        }
        SENT.clear();
        ANSWERS.clear();
    }
    private String settings(String whatsapp){
        return "{\"name\":\"Nile\",\"nameAr\":\"كافيه النيل\",\"serviceRate\":0"+(whatsapp==null?"":",\"whatsapp\":\""+whatsapp+"\"")+"}";
    }
    private TestCafe cafeWithNumber(int daysLeft) throws Exception{
        TestCafe cafe=newCafe();
        ok(as(cafe.token(), json(put("/api/cafe/settings"), settings("010 1111 2222"))));
        changeCafe(cafe.id(), c->c.setPaidUntil(DAY.plusDays(1+daysLeft)));
        return cafe;
    }
    private Integer orderAt(TestCafe cafe,Guest guest,Integer item,int quantity,String method) throws Exception{
        Integer id=read(order(guest, item, quantity, "A"), "$.id");
        if(method!=null){
            ok(as(cafe.token(), put("/api/orders/"+id+"/confirm-payment").param("method", method)));
        }
        return id;
    }
    private void sell(TestCafe cafe) throws Exception{
        clock.set(DAY.atTime(12, 0));
        orderAt(cafe, sitAt(cafe, 1), addItem(cafe, "Tea", 20), 1, "CASH");
    }
    private void runAt(int hour,int minute){
        clock.set(DAY.plusDays(1).atTime(hour, minute));
        messages.sendDue();
    }
    private String onlyBody(){
        assertEquals(1, SENT.size(), SENT::toString);
        return SENT.get(0).form().get("body");
    }
    @Test
    void whatsapp_isSavedClearedAndChecked_andPrivate() throws Exception{
        TestCafe cafe=newCafe();
        ok(as(cafe.token(), json(put("/api/cafe/settings"), settings("+20 101 111 2222"))));
        assertEquals("+20 101 111 2222", read(ok(as(cafe.token(), get("/api/cafe/settings"))), "$.whatsapp"));
        assertTrue((Boolean)read(ok(as(cafe.token(), get("/api/cafe/settings"))), "$.dailyMessage"));
        String info=ok(get("/api/cafe").header("X-Cafe", cafe.slug()));
        assertFalse(info.contains("whatsapp")||info.contains("dailyMessage"), info);
        assertFalse(ok(as(cafe.token(), get("/api/auth/me"))).contains("whatsapp"));
        // A client that does not send it keeps it.
        ok(as(cafe.token(), json(put("/api/cafe/settings"), settings(null))));
        assertEquals("+20 101 111 2222", read(ok(as(cafe.token(), get("/api/cafe/settings"))), "$.whatsapp"));
        fails(400, "invalid phone number", as(cafe.token(), json(put("/api/cafe/settings"), settings("call me"))));
        ok(as(cafe.token(), json(put("/api/cafe/settings"), settings(""))));
        assertNull(read(ok(as(cafe.token(), get("/api/cafe/settings"))), "$.whatsapp"));
    }
    @Test
    void fullMessage_isSentOnceADay() throws Exception{
        TestCafe cafe=cafeWithNumber(7);
        Integer category=addCategory(cafe);
        Integer tea=read(ok(as(cafe.token(), json(post("/api/item/addnewItem"), itemJson("Tea", 20, category, null).replace("صنف", "شاي").replaceFirst("\\{", "{\"cost\":5,")))), "$.id");
        Integer cake=addItem(cafe, category, "Cake", 1200.5, null);
        clock.set(DAY.atTime(12, 0));
        Guest guest=sitAt(cafe, 1);
        orderAt(cafe, guest, tea, 3, "CASH");
        orderAt(cafe, guest, cake, 1, "CASH");
        orderAt(cafe, guest, tea, 2, null);
        Integer cancelled=orderAt(cafe, guest, tea, 1, null);
        ok(as(cafe.token(), put("/api/orders/"+cancelled+"/status").param("status", "CANCELLED")));
        runAt(8, 59);
        runAt(21, 0);
        assertTrue(SENT.isEmpty());
        runAt(9, 0);
        assertEquals(String.join("\n",
            "*ملخص كافيه النيل يوم 10/07/2027*",
            "المبيعات: 1,260.5 ج.م من 2 طلب",
            "أكتر صنف اتطلب: شاي (5)",
            "الملغي: 1 طلب بقيمة 20 ج.م",
            "لسه مدفعش: 40 ج.م",
            "المكسب: 45 ج.م",
            "1 قطعة من غير تكلفة مش محسوبة في المكسب.",
            "",
            "فاضل 7 أيام على تجديد اشتراك Smart Cafe."), onlyBody());
        assertEquals("/instance7/messages/chat", SENT.get(0).uri());
        assertEquals("secret-token", SENT.get(0).form().get("token"));
        assertEquals("+201011112222", SENT.get(0).form().get("to"));
        runAt(9, 15);
        runAt(20, 59);
        assertEquals(1, SENT.size());
    }
    @Test
    void renewalLine_onlyAt7_3_and1() throws Exception{
        for(int days:new int[]{7, 3, 2, 1}){
            forgetOtherCafes();
            TestCafe cafe=cafeWithNumber(days);
            runAt(10, 0);
            if(days==2){
                assertTrue(SENT.isEmpty());
            }else{
                assertEquals("فاضل "+(days==1?"يوم واحد":days+" أيام")+" على تجديد اشتراك Smart Cafe.", onlyBody());
            }
            // A day with nothing to say is also done for today.
            assertEquals(DAY, cafeRepository.findById(cafe.id()).orElseThrow().getMessageDate());
        }
    }
    @Test
    void basicPlan_getsOnlyTheRenewalLine() throws Exception{
        TestCafe cafe=cafeWithNumber(3);
        sell(cafe);
        changeCafe(cafe.id(), c->c.setPlan("BASIC"));
        runAt(10, 0);
        assertEquals("فاضل 3 أيام على تجديد اشتراك Smart Cafe.", onlyBody());
    }
    @Test
    void noNumber_quietDay_orNotConfigured_sendsNothing() throws Exception{
        TestCafe silent=cafeWithNumber(3);
        ok(as(silent.token(), json(put("/api/cafe/settings"), settings(""))));
        cafeWithNumber(20);
        runAt(10, 0);
        assertTrue(SENT.isEmpty());
        TestCafe busy=cafeWithNumber(3);
        clock.set(DAY.plusDays(1).atTime(10, 0));
        for(String[] keys:new String[][]{{"", "token"}, {"instance", " "}}){
            UltraMsgProperties off=new UltraMsgProperties();
            off.setInstance(keys[0]);
            off.setToken(keys[1]);
            off.setUrl("http://127.0.0.1:"+server.getAddress().getPort());
            new DailyMessages(cafeRepository, cafeService, reportService, cafeClock, off).sendDue();
        }
        assertTrue(SENT.isEmpty());
        assertNull(cafeRepository.findById(busy.id()).orElseThrow().getMessageDate());
    }
    @Test
    void oneFailingCafe_doesNotStopTheNext() throws Exception{
        TestCafe broken=cafeWithNumber(3);
        changeCafe(broken.id(), c->c.setPaidUntil(null));
        cafeWithNumber(3);
        cafeWithNumber(1);
        ANSWERS.add(500);
        runAt(10, 0);
        assertEquals(2, SENT.size());
        assertEquals("فاضل يوم واحد على تجديد اشتراك Smart Cafe.", SENT.get(1).form().get("body"));
        // One try a day.
        runAt(10, 15);
        assertEquals(2, SENT.size());
    }
}
