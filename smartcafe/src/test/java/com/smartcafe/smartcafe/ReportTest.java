package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
public class ReportTest extends IntegrationTest {
    private static final LocalDate DAY=LocalDate.of(2027, 7, 10);
    private TestCafe cafe;
    private Integer tea;
    private Integer cake;
    private Guest guest;
    @BeforeEach
    void setup() throws Exception{
        cafe=newCafe();
        changeCafe(cafe.id(), c->c.setPaidUntil(LocalDate.of(2028, 1, 1)));
        Integer categoryId=addCategory(cafe);
        tea=addItem(cafe, categoryId, "Tea", 20, null);
        cake=addItem(cafe, categoryId, "Cake", 65.5, null);
        guest=sitAt(cafe, 3);
    }
    private Integer orderAt(java.time.LocalDateTime time,Integer item,int quantity,String paidWith) throws Exception{
        clock.set(time);
        Integer id=read(order(guest, item, quantity, "A"), "$.id");
        if(paidWith!=null){
            ok(as(cafe.token(), put("/api/orders/"+id+"/confirm-payment").param("method", paidWith)));
        }
        return id;
    }
    private MockHttpServletRequestBuilder report(String path,LocalDate from,LocalDate to){
        return as(cafe.token(), get(path).param("from", from.toString()).param("to", to.toString()));
    }
    @Test
    void summary_matchesHandComputedNumbers() throws Exception{
        // The period before: 9 July, one paid and one unpaid order.
        orderAt(DAY.minusDays(1).atTime(12, 0), tea, 1, "CASH");             // 20 + 2.40 = 22.40
        orderAt(DAY.minusDays(1).atTime(13, 0), tea, 1, null);
        orderAt(DAY.minusDays(3).atTime(13, 0), tea, 9, "CASH");             // too early for both
        // 10 July
        orderAt(DAY.atTime(9, 15), tea, 2, "CASH");                          // 40 + 4.80 = 44.80
        orderAt(DAY.atTime(9, 45), cake, 1, "INSTAPAY");                     // 65.50 + 7.86 = 73.36
        orderAt(DAY.atTime(22, 0), cake, 2, null);                           // 131 + 15.72 = 146.72, not paid
        Integer cancelled=orderAt(DAY.plusDays(1).atTime(2, 0), tea, 5, null); // 100 + 12 = 112, still 10 July
        ok(as(newStaff(cafe, "CASHIER"), put("/api/orders/"+cancelled+"/status").param("status", "CANCELLED").param("reason", "=wrong table")));
        // 11 July
        orderAt(DAY.plusDays(1).atTime(9, 0), tea, 1, "CASH");               // 22.40
        mockMvc.perform(report("/api/reports/summary", DAY, DAY.plusDays(1)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.from").value("2027-07-10"))
            .andExpect(jsonPath("$.to").value("2027-07-11"))
            .andExpect(jsonPath("$.revenue").value(140.56))
            .andExpect(jsonPath("$.ordersCount").value(4))
            .andExpect(jsonPath("$.paidCount").value(3))
            .andExpect(jsonPath("$.averageOrder").value(46.85))
            .andExpect(jsonPath("$.unpaidTotal").value(146.72))
            .andExpect(jsonPath("$.serviceTotal").value(15.06))
            .andExpect(jsonPath("$.cancelledCount").value(1))
            .andExpect(jsonPath("$.cancelledTotal").value(112.0))
            .andExpect(jsonPath("$.byMethod[*].method", contains("INSTAPAY", "CASH")))
            .andExpect(jsonPath("$.byMethod[*].total", contains(73.36, 67.2)))
            .andExpect(jsonPath("$.byMethod[*].count", contains(1, 2)))
            .andExpect(jsonPath("$.byDay[*].date", contains("2027-07-10", "2027-07-11")))
            .andExpect(jsonPath("$.byDay[*].total", contains(118.16, 22.4)))
            .andExpect(jsonPath("$.byDay[*].count", contains(3, 1)))
            .andExpect(jsonPath("$.byHour", hasSize(24)))
            .andExpect(jsonPath("$.byHour[9].hour").value(9))
            .andExpect(jsonPath("$.byHour[9].count").value(3))
            .andExpect(jsonPath("$.byHour[22].count").value(1))
            .andExpect(jsonPath("$.byHour[2].count").value(0))
            .andExpect(jsonPath("$.topItems[*].name", contains("Cake", "Tea")))
            .andExpect(jsonPath("$.topItems[*].quantity", contains(3, 3)))
            .andExpect(jsonPath("$.topItems[*].total", contains(196.5, 60.0)))
            .andExpect(jsonPath("$.cancellations", hasSize(1)))
            .andExpect(jsonPath("$.cancellations[0].number").value(4))
            .andExpect(jsonPath("$.cancellations[0].date").value("2027-07-10"))
            .andExpect(jsonPath("$.cancellations[0].total").value(112.0))
            .andExpect(jsonPath("$.cancellations[0].by").value("CASHIER name"))
            .andExpect(jsonPath("$.cancellations[0].reason").value("=wrong table"))
            .andExpect(jsonPath("$.previous.revenue").value(22.4))
            .andExpect(jsonPath("$.previous.ordersCount").value(2));
    }
    @Test
    void emptyPeriod_isAllZero() throws Exception{
        mockMvc.perform(report("/api/reports/summary", DAY, DAY))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.revenue").value(0.0))
            .andExpect(jsonPath("$.averageOrder").value(0.0))
            .andExpect(jsonPath("$.byDay", hasSize(1)))
            .andExpect(jsonPath("$.topItems", hasSize(0)))
            .andExpect(jsonPath("$.previous.ordersCount").value(0));
    }
    private String costed(Integer itemId,String cost) throws Exception{
        Integer categoryId=read(ok(as(cafe.token(), get("/api/category/getAllCategories"))), "$[0].id");
        return itemId==tea?itemJson("Tea", 20, categoryId, null).replaceFirst("\\{", "{\"cost\":"+cost+","):itemJson("Cake", 65.5, categoryId, null).replaceFirst("\\{", "{\"cost\":"+cost+",");
    }
    private void setCost(Integer itemId,String cost) throws Exception{
        ok(as(cafe.token(), json(put("/api/item/updateItem/"+itemId), costed(itemId, cost))));
    }
    private String costs() throws Exception{
        return ok(as(cafe.token(), get("/api/item/costs")));
    }
    @Test
    void cost_isKept_cleared_andChecked() throws Exception{
        assertEquals("{}", costs());
        setCost(tea, "7.456");
        assertEquals("{\""+tea+"\":7.46}", costs());
        // Not sent: the saved cost stays.
        setCost(tea, "null");
        assertEquals("{\""+tea+"\":7.46}", costs());
        for(String cost:List.of("-1", "100000.01", "\"NaN\"", "\"Infinity\"")){
            fails(400, "cost must be between 0 and 100000", as(cafe.token(), json(put("/api/item/updateItem/"+tea), costed(tea, cost))));
        }
        setCost(tea, "0");
        assertEquals("{}", costs());
        setCost(tea, "100000");
        ok(as(cafe.token(), delete("/api/item/deleteItem/"+tea)));
        assertEquals("{}", costs());
    }
    @Test
    void cost_isNeverShownToGuests() throws Exception{
        setCost(tea, "7");
        Integer categoryId=read(ok(as(cafe.token(), get("/api/category/getAllCategories"))), "$[0].id");
        List<String> answers=new java.util.ArrayList<>();
        answers.add(ok(get("/api/item/getAllCategories").header("X-Cafe", cafe.slug())));
        answers.add(ok(get("/api/item/category/"+categoryId).header("X-Cafe", cafe.slug())));
        answers.add(ok(addToCart(guest, tea, 1, "A")));
        answers.add(ok(as(guest, get("/api/cart"))));
        String placed=ok(as(guest, post("/api/orders")));
        answers.add(placed);
        answers.add(ok(as(guest, get("/api/orders/"+read(placed, "$.id")))));
        answers.add(ok(as(guest, get("/api/session/bill"))));
        for(String answer:answers){
            assertFalse(answer.contains("\"cost\""), answer);
        }
    }
    @Test
    void profit_countsPaidPiecesWithACost_ofThisCafeOnly() throws Exception{
        String path="/api/reports/summary";
        orderAt(DAY.atTime(9, 0), tea, 1, "CASH");
        mockMvc.perform(report(path, DAY, DAY))
            .andExpect(jsonPath("$.profit").value(nullValue()))
            .andExpect(jsonPath("$.uncostedCount").value(1));
        setCost(tea, "5");
        orderAt(DAY.atTime(10, 0), tea, 2, "CASH");
        orderAt(DAY.atTime(11, 0), cake, 3, "CASH");
        orderAt(DAY.atTime(12, 0), tea, 4, null);
        Integer cancelled=orderAt(DAY.atTime(13, 0), tea, 5, null);
        ok(as(cafe.token(), put("/api/orders/"+cancelled+"/status").param("status", "CANCELLED")));
        TestCafe other=newCafe();
        changeCafe(other.id(), c->c.setPaidUntil(LocalDate.of(2028, 1, 1)));
        Integer otherItem=addItem(other, "Juice", 100);
        Integer otherOrder=read(order(sitAt(other, 1), otherItem, 7, "B"), "$.id");
        ok(as(other.token(), put("/api/orders/"+otherOrder+"/confirm-payment")));
        // 3 paid teas x (20 - 5). The service charge is not part of it.
        mockMvc.perform(report(path, DAY, DAY))
            .andExpect(jsonPath("$.profit").value(45.0))
            .andExpect(jsonPath("$.uncostedCount").value(3));
        mockMvc.perform(as(other.token(), get(path).param("from", DAY.toString()).param("to", DAY.toString())))
            .andExpect(jsonPath("$.profit").value(nullValue()))
            .andExpect(jsonPath("$.uncostedCount").value(7));
        mockMvc.perform(report(path, DAY.plusDays(1), DAY.plusDays(1)))
            .andExpect(jsonPath("$.profit").value(nullValue()))
            .andExpect(jsonPath("$.uncostedCount").value(0));
    }
    @Test
    void range_isLimited() throws Exception{
        for(String path:List.of("/api/reports/summary", "/api/reports/orders.csv")){
            ok(report(path, DAY, DAY.plusDays(91)));
            fails(400, "date range must be at most 92 days", report(path, DAY, DAY.plusDays(92)));
            fails(400, "invalid date range", report(path, DAY, DAY.minusDays(1)));
            fails(400, "invalid date range", report(path, LocalDate.MIN, LocalDate.MIN));
            fails(400, "invalid date range", report(path, LocalDate.MAX, LocalDate.MAX));
            fails(400, "invalid request", as(cafe.token(), get(path).param("from", "x").param("to", "y")));
        }
    }
    @Test
    void csv_isReadableInArabic_andCanNotRunFormulas() throws Exception{
        clock.set(DAY.atTime(23, 30));
        ok(as(cafe.token(), json(put("/api/item/updateItem/"+tea), itemJson("شاي \\\"كشري\\\"", 20, read(ok(as(cafe.token(), get("/api/category/getAllCategories"))), "$[0].id"), null))));
        ok(addToCart(guest, tea, 2, "A"));
        ok(addToCart(guest, cake, 1, "B"));
        Integer id=read(ok(as(guest, post("/api/orders"))), "$.id");
        for(String start:List.of("=", "+", "-", "@")){
            Integer next=read(order(guest, tea, 1, "A"), "$.id");
            ok(as(cafe.token(), put("/api/orders/"+next+"/status").param("status", "CANCELLED").param("reason", start+"HYPERLINK(\"http://evil.test\")")));
        }
        ok(as(cafe.token(), put("/api/orders/"+id+"/confirm-payment")));
        byte[] bytes=mockMvc.perform(report("/api/reports/orders.csv", DAY, DAY))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Type", "text/csv;charset=UTF-8"))
            .andExpect(header().string("Content-Disposition", "attachment; filename=\"orders-2027-07-10-2027-07-10.csv\""))
            .andReturn().getResponse().getContentAsByteArray();
        assertArrayEquals(new byte[]{(byte)0xEF,(byte)0xBB,(byte)0xBF}, java.util.Arrays.copyOf(bytes, 3));
        String[] lines=new String(bytes, 3, bytes.length-3, StandardCharsets.UTF_8).split("\r\n");
        assertEquals(6, lines.length);
        assertEquals("\"Date\",\"Number\",\"Time\",\"Table\",\"Status\",\"Payment\",\"Method\",\"Items\",\"Subtotal\",\"Service\",\"Total\",\"Paid by\",\"Cancelled by\",\"Cancel reason\"", lines[0]);
        assertEquals("\"2027-07-10\",\"1\",\"23:30\",\"3\",\"PENDING\",\"PAID\",\"CASH\",\"2x شاي \"\"كشري\"\", 1x Cake\",\"105.50\",\"12.66\",\"118.16\",\"Owner\",\"\",\"\"", lines[1]);
        for(int i=2;i<lines.length;i++){
            assertTrue(lines[i].endsWith(",\"'"+"=+-@".charAt(i-2)+"HYPERLINK(\"\"http://evil.test\"\")\""), lines[i]);
        }
    }
}
