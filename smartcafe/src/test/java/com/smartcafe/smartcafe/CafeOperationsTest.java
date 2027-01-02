package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import com.jayway.jsonpath.JsonPath;
// Options, bill, order numbers, service requests, tables, staff and settings.
public class CafeOperationsTest extends IntegrationTest {
    private static final String OPTIONS="[{\"name\":\"Size\",\"nameAr\":\"الحجم\",\"required\":true,\"multiple\":false,\"choices\":[{\"name\":\"Small\",\"nameAr\":\"صغير\",\"price\":0},{\"name\":\"Large\",\"nameAr\":\"كبير\",\"price\":15.5}]},"
        +"{\"name\":\"Extras\",\"nameAr\":\"إضافات\",\"required\":false,\"multiple\":true,\"choices\":[{\"name\":\"Shot\",\"price\":10},{\"name\":\"Syrup\",\"price\":5.25}]}]";
    private TestCafe cafe;
    private Integer categoryId;
    @BeforeEach
    void setup() throws Exception{
        cafe=newCafe();
        categoryId=addCategory(cafe);
    }
    private MockHttpServletRequestBuilder admin(MockHttpServletRequestBuilder request){
        return as(cafe.token(), request);
    }
    private MockHttpServletRequestBuilder saveItem(Integer id,double price,String options){
        return admin(json(put("/api/item/updateItem/"+id), itemJson("Latte", price, categoryId, options)));
    }
    private String item(Integer id) throws Exception{
        List<Object> found=read(ok(admin(get("/api/item/getAllCategories"))), "$[?(@.id=="+id+")]");
        return JsonPath.parse(found.get(0)).jsonString();
    }
    @Test
    void options_areSavedChosenAndPriced() throws Exception{
        Integer id=addItem(cafe, categoryId, "Latte", 50, OPTIONS);
        String item=item(id);
        String small=read(item, "$.options[0].choices[0].id");
        String large=read(item, "$.options[0].choices[1].id");
        String shot=read(item, "$.options[1].choices[0].id");
        String syrup=read(item, "$.options[1].choices[1].id");
        assertEquals(6, List.of(small, large, shot, syrup, read(item, "$.options[0].id"), read(item, "$.options[1].id")).stream().distinct().count());
        assertEquals("الحجم", read(item, "$.options[0].nameAr"));
        assertEquals(true, read(item, "$.options[0].required"));
        assertEquals(15.5, JsonPath.<Double>read(item, "$.options[0].choices[1].price"));
        Guest guest=sitAt(cafe, 1);
        fails(400, "choose an option for Size", addToCart(guest, id, 1, "A"));
        fails(400, "choose an option for Size", addToCart(guest, id, 1, "A", shot));
        fails(400, "invalid option", addToCart(guest, id, 1, "A", small, large));
        fails(400, "invalid option", addToCart(guest, id, 1, "A", small, "nope"));
        fails(400, "invalid option", addToCart(guest, id, 1, "A", small, small));
        mockMvc.perform(addToCart(guest, id, 2, "A", syrup, large, shot))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.unitPrice").value(80.75))
            .andExpect(jsonPath("$.options[*].name", contains("Large", "Shot", "Syrup")))
            .andExpect(jsonPath("$.options[0].nameAr").value("كبير"))
            .andExpect(jsonPath("$.menuItem.price").value(50.0));
        mockMvc.perform(as(guest, post("/api/orders")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.subtotal").value(161.5))
            .andExpect(jsonPath("$.serviceAmount").value(19.38))
            .andExpect(jsonPath("$.total").value(180.88))
            .andExpect(jsonPath("$.items[0].unitPrice").value(80.75))
            .andExpect(jsonPath("$.items[0].options[*].price", contains(15.5, 10.0, 5.25)));
    }
    @Test
    void options_keepKnownIds_andRejectBadOnes() throws Exception{
        Integer id=addItem(cafe, categoryId, "Latte", 50, OPTIONS);
        String before=item(id);
        // A client that knows nothing about options leaves them alone.
        ok(saveItem(id, 50, null));
        assertEquals(JsonPath.<Object>read(before, "$.options"), JsonPath.<Object>read(item(id), "$.options"));
        String size=read(before, "$.options[0].id");
        String large=read(before, "$.options[0].choices[1].id");
        ok(saveItem(id, 50, "[{\"id\":\""+size+"\",\"name\":\"Cup\",\"choices\":[{\"id\":\""+large+"\",\"name\":\"XL\",\"price\":20},{\"id\":\""+large+"\",\"name\":\"Copy\",\"price\":1},{\"id\":\"made-up\",\"name\":\"New\",\"price\":1}]}]"));
        String after=item(id);
        assertEquals(size, read(after, "$.options[0].id"));
        assertEquals(large, read(after, "$.options[0].choices[0].id"));
        assertNotEquals(large, read(after, "$.options[0].choices[1].id"));
        assertNotEquals("made-up", read(after, "$.options[0].choices[2].id"));
        assertEquals(false, read(after, "$.options[0].required"));
        String choice="{\"name\":\"C\",\"price\":1}";
        String group="{\"name\":\"G\",\"choices\":["+choice+"]}";
        fails(400, "an item can have at most 6 option groups", saveItem(id, 50, "["+String.join(",", java.util.Collections.nCopies(7, group))+"]"));
        fails(400, "an option group needs 1 to 12 choices", saveItem(id, 50, "[{\"name\":\"G\",\"choices\":[]}]"));
        fails(400, "an option group needs 1 to 12 choices", saveItem(id, 50, "[{\"name\":\"G\"}]"));
        fails(400, "an option group needs 1 to 12 choices", saveItem(id, 50, "[{\"name\":\"G\",\"choices\":["+String.join(",", java.util.Collections.nCopies(13, choice))+"]}]"));
        fails(400, "option name is required", saveItem(id, 50, "["+group.replace("\"C\"", "\" \"")+"]"));
        fails(400, "option name must be at most 40 characters", saveItem(id, 50, "["+group.replace("\"G\"", "\""+"x".repeat(41)+"\"")+"]"));
        for(String price:List.of("-1", "10000.01", "1e999")){
            fails(400, "option price must be between 0 and 10000", saveItem(id, 50, "["+group.replace(":1}", ":"+price+"}")+"]"));
        }
        ok(saveItem(id, 50, "["+String.join(",", java.util.Collections.nCopies(6, "{\"name\":\""+"ش".repeat(40)+"\",\"nameAr\":\""+"ش".repeat(40)+"\",\"choices\":["+String.join(",", java.util.Collections.nCopies(12, "{\"name\":\""+"\\\"".repeat(40)+"\",\"nameAr\":\""+"ش".repeat(40)+"\",\"price\":10000}"))+"]}"))+"]"));
        ok(saveItem(id, 50, "[]"));
        assertEquals(List.of(), read(item(id), "$.options"));
    }
    @Test
    void changedMenu_asksTheGuestToAddAgain() throws Exception{
        Integer id=addItem(cafe, categoryId, "Latte", 50, OPTIONS);
        String item=item(id);
        String small=read(item, "$.options[0].choices[0].id");
        String options=JsonPath.parse((Object)read(item, "$.options")).jsonString();
        Guest guest=sitAt(cafe, 1);
        Integer line=read(ok(addToCart(guest, id, 1, "A", small)), "$.id");
        String again="Latte changed, please add it again";
        ok(saveItem(id, 55, options));
        fails(400, again, as(guest, post("/api/orders")));
        // The cart still shows what the guest agreed to.
        mockMvc.perform(as(guest, get("/api/cart"))).andExpect(jsonPath("$[0].unitPrice").value(50.0));
        ok(saveItem(id, 50, options.replace("\"required\":false", "\"required\":true")));
        fails(400, again, as(guest, post("/api/orders")));
        ok(saveItem(id, 50, "[{\"name\":\"Size\",\"required\":true,\"choices\":[{\"name\":\"Small\",\"price\":0}]}]"));
        fails(400, again, as(guest, post("/api/orders")));
        mockMvc.perform(as(guest, get("/api/cart"))).andExpect(jsonPath("$[0].options", hasSize(0)));
        ok(as(guest, delete("/api/cart/items/"+line)));
        ok(addToCart(guest, id, 1, "A", (String)read(item(id), "$.options[0].choices[0].id")));
        ok(as(guest, post("/api/orders")));
    }
    @Test
    void bill_splitsByPerson_withoutCancelledOrders() throws Exception{
        Integer tea=addItem(cafe, categoryId, "Tea", 33.35, null);
        Guest guest=sitAt(cafe, 4);
        for(String name:List.of("Ali", "Mona", "Sara")){
            ok(addToCart(guest, tea, 1, name));
        }
        Integer first=read(ok(as(guest, post("/api/orders"))), "$.id");
        Integer second=read(order(guest, tea, 2, "Ali"), "$.id");
        Integer cancelled=read(order(guest, tea, 10, "Mona"), "$.id");
        ok(admin(put("/api/orders/"+cancelled+"/status").param("status", "CANCELLED")));
        ok(admin(put("/api/orders/"+second+"/confirm-payment")));
        // 100.05 + 12.01 and 66.70 + 8.00. 20.01 of service over 166.75: Ali 12.006, the others 4.002 each.
        mockMvc.perform(as(guest, get("/api/session/bill")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.tableNumber").value(4))
            .andExpect(jsonPath("$.orders[*].id", contains(first, second)))
            .andExpect(jsonPath("$.subtotal").value(166.75))
            .andExpect(jsonPath("$.service").value(20.01))
            .andExpect(jsonPath("$.total").value(186.76))
            .andExpect(jsonPath("$.paid").value(74.7))
            .andExpect(jsonPath("$.due").value(112.06))
            .andExpect(jsonPath("$.people[*].name", contains("Ali", "Mona", "Sara")))
            .andExpect(jsonPath("$.people[*].service", contains(12.01, 4.0, 4.0)))
            .andExpect(jsonPath("$.people[*].total", contains(112.06, 37.35, 37.35)));
    }
    @Test
    void serviceRate_ofTheCafe_isUsed() throws Exception{
        changeCafe(cafe.id(), c->c.setServiceRate(0));
        Integer tea=addItem(cafe, categoryId, "Tea", 20, null);
        mockMvc.perform(addToCart(sitAt(cafe, 1), tea, 1, "A")).andExpect(status().isOk());
        mockMvc.perform(as(sitAt(cafe, 1), post("/api/orders"))).andExpect(jsonPath("$.serviceAmount").value(0.0)).andExpect(jsonPath("$.total").value(20.0));
        changeCafe(cafe.id(), c->c.setServiceRate(0.145));
        String order=order(sitAt(cafe, 1), tea, 1, "A");
        assertEquals(2.9, JsonPath.<Double>read(order, "$.serviceAmount"));
    }
    @Test
    void orderNumbers_restartAtFiveInCairo() throws Exception{
        changeCafe(cafe.id(), c->c.setPaidUntil(LocalDate.of(2028, 1, 1)));
        Integer tea=addItem(cafe, categoryId, "Tea", 20, null);
        LocalDate day=LocalDate.of(2027, 7, 10);
        Object[][] steps={{day.atTime(5, 0), 1}, {day.atTime(23, 59), 2}, {day.plusDays(1).atTime(0, 0), 3}, {day.plusDays(1).atTime(4, 59, 59), 4}, {day.plusDays(1).atTime(5, 0), 1}, {day.plusDays(1).atTime(5, 1), 2}};
        Guest guest=sitAt(cafe, 1);
        for(Object[] step:steps){
            clock.set((LocalDateTime)step[0]);
            assertEquals(step[1], JsonPath.<Integer>read(order(guest, tea, 1, "A"), "$.number"), step[0].toString());
        }
        // Another cafe counts for itself.
        TestCafe other=newCafe();
        changeCafe(other.id(), c->c.setPaidUntil(LocalDate.of(2028, 1, 1)));
        assertEquals(1, JsonPath.<Integer>read(order(sitAt(other, 1), addItem(other, "Tea", 1), 1, "A"), "$.number"));
        mockMvc.perform(admin(get("/api/orders").param("date", day.toString()))).andExpect(jsonPath("$[*].number", contains(1, 2, 3, 4)));
        mockMvc.perform(admin(get("/api/orders").param("date", day.plusDays(1).toString()))).andExpect(jsonPath("$[*].number", contains(1, 2)));
    }
    // Egypt moves its clocks at midnight, so 05:00 is four or six real hours after it on those nights.
    @Test
    void businessDay_startsAtFive_alsoWhenTheClocksChange() throws Exception{
        for(LocalDate change:List.of(LocalDate.of(2027, 4, 30), LocalDate.of(2027, 10, 29))){
            for(LocalDate date:List.of(change.minusDays(1), change, change.plusDays(1))){
                assertEquals(date.minusDays(1), businessDate(date.atTime(4, 59)), date.toString());
                assertEquals(date, businessDate(date.atTime(5, 0)), date.toString());
            }
        }
    }
    private LocalDate businessDate(LocalDateTime cairo){
        return com.smartcafe.smartcafe.service.CafeClock.businessDate(com.smartcafe.smartcafe.service.CafeClock.toUtc(cairo));
    }
    @Test
    void openOrders_stayVisible_forTwoDays() throws Exception{
        changeCafe(cafe.id(), c->c.setPaidUntil(LocalDate.of(2028, 1, 1)));
        Integer tea=addItem(cafe, categoryId, "Tea", 20, null);
        Guest guest=sitAt(cafe, 1);
        LocalDateTime start=LocalDate.of(2027, 7, 10).atTime(20, 0);
        clock.set(start);
        Integer pending=read(order(guest, tea, 1, "pending"), "$.id");
        Integer unpaid=read(order(guest, tea, 1, "delivered, not paid"), "$.id");
        Integer finished=read(order(guest, tea, 1, "delivered and paid"), "$.id");
        Integer cancelled=read(order(guest, tea, 1, "cancelled"), "$.id");
        for(Integer id:List.of(unpaid, finished)){
            ok(admin(put("/api/orders/"+id+"/status").param("status", "DELIVERED")));
        }
        ok(admin(put("/api/orders/"+finished+"/confirm-payment")));
        ok(admin(put("/api/orders/"+cancelled+"/status").param("status", "CANCELLED")));
        mockMvc.perform(admin(get("/api/orders"))).andExpect(jsonPath("$[*].id", contains(pending, unpaid, finished, cancelled)));
        for(int day=1;day<=2;day++){
            clock.set(start.plusDays(day));
            mockMvc.perform(admin(get("/api/orders"))).andExpect(jsonPath("$[*].id", contains(pending, unpaid)));
        }
        clock.set(start.plusDays(3));
        mockMvc.perform(admin(get("/api/orders"))).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(admin(get("/api/orders").param("date", "2027-07-10"))).andExpect(jsonPath("$", hasSize(4)));
    }
    @Test
    void sessionEnd_asksAboutUnpaidOrders_andClosesRequests() throws Exception{
        Integer tea=addItem(cafe, categoryId, "Tea", 20, null);
        Guest guest=sitAt(cafe, 1);
        String end="/api/session/end/"+guest.tableId();
        Integer orderId=read(order(guest, tea, 1, "A"), "$.id");
        ok(as(guest, json(post("/api/service-requests"), "{\"type\":\"BILL\"}")));
        String cashier=newStaff(cafe, "CASHIER");
        fails(400, "table has unpaid orders", as(cashier, put(end)));
        fails(400, "table has unpaid orders", as(cashier, put(end).param("force", "false")));
        ok(as(guest, post("/api/orders/"+orderId+"/pay").param("method", "CASH")));
        fails(400, "table has unpaid orders", as(cashier, put(end)));
        mockMvc.perform(as(cashier, put(end).param("force", "true")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ENDED"))
            .andExpect(jsonPath("$.tableNumber").value(1));
        mockMvc.perform(admin(get("/api/service-requests"))).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(admin(get("/api/tables"))).andExpect(jsonPath("$[0].status").value("AVAILABLE"));
        fails(404, "session not found", as(cashier, put(end)));
        Guest next=sitAt(cafe, 1);
        assertNotEquals(guest.sessionId(), next.sessionId());
        Integer second=read(order(next, tea, 1, "B"), "$.id");
        ok(as(cashier, put("/api/orders/"+second+"/status").param("status", "CANCELLED")));
        ok(as(cashier, put(end)));
    }
    @Test
    void serviceRequests_areNotRepeated() throws Exception{
        Guest guest=sitAt(cafe, 2);
        String barista=newStaff(cafe, "BARISTA");
        Integer waiter=read(ok(as(guest, json(post("/api/service-requests"), "{\"type\":\"WAITER\"}"))), "$.id");
        assertEquals(waiter, JsonPath.<Integer>read(ok(as(guest, json(post("/api/service-requests"), "{\"type\":\"WAITER\"}"))), "$.id"));
        Integer bill=read(ok(as(guest, json(post("/api/service-requests"), "{\"type\":\"BILL\"}"))), "$.id");
        fails(400, "invalid request type", as(guest, json(post("/api/service-requests"), "{\"type\":\"DANCE\"}")));
        fails(400, "invalid request type", as(guest, json(post("/api/service-requests"), "{}")));
        mockMvc.perform(as(barista, get("/api/service-requests")))
            .andExpect(jsonPath("$[*].id", contains(waiter, bill)))
            .andExpect(jsonPath("$[0].type").value("WAITER"))
            .andExpect(jsonPath("$[0].tableNumber").value(2))
            .andExpect(jsonPath("$[0].createdAt", endsWith("Z")));
        ok(as(barista, put("/api/service-requests/"+waiter+"/done")));
        ok(as(barista, put("/api/service-requests/"+waiter+"/done")));
        mockMvc.perform(as(barista, get("/api/service-requests"))).andExpect(jsonPath("$[*].id", contains(bill)));
        assertNotEquals(waiter, JsonPath.<Integer>read(ok(as(guest, json(post("/api/service-requests"), "{\"type\":\"WAITER\"}"))), "$.id"));
        fails(404, "service request not found", as(barista, put("/api/service-requests/999999/done")));
    }
    @Test
    void tables_addEditArchiveAndRotate() throws Exception{
        Integer id=read(ok(admin(json(post("/api/tables/addTable"), "{\"id\":1,\"number\":5,\"seats\":6,\"qrToken\":\"mine\",\"status\":\"BROKEN\"}"))), "$.id");
        String qr=qrToken(cafe, 5);
        assertNotEquals("mine", qr);
        fails(409, "table number already exists", admin(json(post("/api/tables/addTable"), "{\"number\":5,\"seats\":2}")));
        fails(409, "table number already exists", admin(json(put("/api/tables/"+id), "{\"number\":1,\"seats\":2}")));
        for(String body:List.of("{}", "{\"number\":0,\"seats\":2}", "{\"number\":-1,\"seats\":2}")){
            fails(400, "table number must be between 1 and 9999", admin(json(post("/api/tables/addTable"), body)));
        }
        fails(400, "seats must be between 1 and 100", admin(json(post("/api/tables/addTable"), "{\"number\":6,\"seats\":0}")));
        mockMvc.perform(admin(json(put("/api/tables/"+id), "{\"number\":5,\"seats\":8}"))).andExpect(status().isOk()).andExpect(jsonPath("$.seats").value(8)).andExpect(jsonPath("$.status").value("AVAILABLE"));
        Guest guest=sitAt(cafe, 5);
        fails(400, "table has an active session", admin(delete("/api/tables/"+id)));
        String rotated=ok(admin(post("/api/tables/"+id+"/rotate-qr")));
        assertEquals(5, JsonPath.<Integer>read(rotated, "$.length()"));
        assertTrue(JsonPath.<String>read(rotated, "$.accessCode").matches("\\d{4}"));
        assertEquals(5, JsonPath.<Integer>read(rotated, "$.number"));
        fails(404, "Table not found", get("/api/tables/"+qr));
        fails(404, "Table not found", post("/api/session/start/"+qr));
        // People who already sit there are not thrown out.
        ok(as(guest, get("/api/cart")));
        String fresh=read(rotated, "$.qrToken");
        assertEquals(guest.sessionId(), JsonPath.<Integer>read(ok(post("/api/session/start/"+fresh)), "$.id"));
        ok(admin(put("/api/session/end/"+id)));
        ok(admin(delete("/api/tables/"+id)));
        fails(404, "Table not found", post("/api/session/start/"+fresh));
        fails(404, "Table not found", admin(delete("/api/tables/"+id)));
        mockMvc.perform(admin(get("/api/tables"))).andExpect(jsonPath("$[*].number", contains(1, 2, 3, 4)));
        ok(admin(json(post("/api/tables/addTable"), "{\"number\":5,\"seats\":2}")));
    }
    @Test
    void staff_rules() throws Exception{
        String email=unique("ali")+"@cafe.test";
        Integer id=read(ok(admin(json(post("/api/staff"), staffJson("Ali", email.toUpperCase(), "BARISTA")))), "$.id");
        mockMvc.perform(admin(get("/api/staff")))
            .andExpect(jsonPath("$", hasSize(2)))
            .andExpect(jsonPath("$[0].role").value("ADMIN"))
            .andExpect(jsonPath("$[1].length()").value(5))
            .andExpect(jsonPath("$[1].email").value(email))
            .andExpect(jsonPath("$[1].active").value(true));
        fails(409, "email already used", admin(json(post("/api/staff"), staffJson("Ali", email, "BARISTA"))));
        fails(409, "email already used", admin(json(post("/api/staff"), staffJson("Ali", "owner@platform.test", "BARISTA"))));
        for(String role:List.of("SUPER_ADMIN", "USER", "")){
            fails(400, "invalid role", admin(json(post("/api/staff"), staffJson("X", unique("x")+"@cafe.test", role))));
            fails(400, "invalid role", admin(json(put("/api/staff/"+id), "{\"name\":\"Ali\",\"role\":\""+role+"\",\"active\":true}")));
        }
        fails(400, "password must be 8 to 72 characters", admin(json(post("/api/staff"), staffJson("X", unique("x")+"@cafe.test", "BARISTA").replace(PASSWORD, "short"))));
        fails(400, "password must be 8 to 72 characters", admin(json(put("/api/staff/"+id), "{\"name\":\"Ali\",\"role\":\"BARISTA\",\"active\":true,\"password\":\"short\"}")));
        Integer own=read(ok(admin(get("/api/staff"))), "$[0].id");
        String self="{\"name\":\"Boss\",\"role\":\"%s\",\"active\":%s%s}";
        fails(400, "you can not change your own access", admin(json(put("/api/staff/"+own), self.formatted("BARISTA", true, ""))));
        fails(400, "you can not change your own access", admin(json(put("/api/staff/"+own), self.formatted("ADMIN", false, ""))));
        fails(400, "you can not change your own access", admin(json(put("/api/staff/"+own), self.formatted("ADMIN", true, ",\"password\":\"new-password\""))));
        mockMvc.perform(admin(json(put("/api/staff/"+own), self.formatted("ADMIN", true, "")))).andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Boss"));
        ok(admin(get("/api/auth/me")));
    }
    @Test
    void superAdmin_isHiddenFromTheOtherAdminsOfItsCafe() throws Exception{
        String platform=superAdmin();
        String email=unique("partner")+"@cafe.test";
        ok(as(platform, json(post("/api/staff"), staffJson("Partner", email, "ADMIN"))));
        String partner=login(email, PASSWORD);
        String staff=ok(as(partner, get("/api/staff")));
        assertFalse(staff.contains("owner@platform.test"), staff);
        Integer id=read(ok(as(partner, get("/api/auth/me"))), "$.cafe.id");
        assertEquals(1, id);
        fails(404, "user not found", as(partner, json(put("/api/staff/1"), "{\"name\":\"X\",\"role\":\"BARISTA\",\"active\":false}")));
        fails(403, "not allowed", as(partner, get("/api/admin/overview")));
        ok(as(platform, get("/api/admin/overview")));
    }
    @Test
    void settings_areValidatedAndPublic() throws Exception{
        String good="{\"name\":\"كافيه البلد\",\"nameAr\":\"البلد\",\"phone\":\"+20 101 111 2222\",\"logo\":null,\"accentColor\":\"#A1b2C3\",\"serviceRate\":0.14,\"instapayHandle\":\"balad@instapay\",\"bookingEnabled\":false}";
        mockMvc.perform(admin(json(put("/api/cafe/settings"), good)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("كافيه البلد"))
            .andExpect(jsonPath("$.plan").value("PRO"))
            .andExpect(jsonPath("$.trial").value(true))
            .andExpect(jsonPath("$.daysLeft").value(14))
            .andExpect(jsonPath("$.status").value("ACTIVE"));
        mockMvc.perform(get("/api/cafe").header("X-Cafe", cafe.slug()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(10))
            .andExpect(jsonPath("$.slug").value(cafe.slug()))
            .andExpect(jsonPath("$.accentColor").value("#A1b2C3"))
            .andExpect(jsonPath("$.serviceRate").value(0.14))
            .andExpect(jsonPath("$.phone").value("+20 101 111 2222"))
            .andExpect(jsonPath("$.instapayHandle").value("balad@instapay"))
            .andExpect(jsonPath("$.bookingEnabled").value(false));
        fails(400, "name is required", admin(json(put("/api/cafe/settings"), good.replace("كافيه البلد", ""))));
        for(String color:List.of("red", "#12345", "#1234567", "#12345g", "#123456;x")){
            fails(400, "invalid color", admin(json(put("/api/cafe/settings"), good.replace("#A1b2C3", color))));
        }
        for(String rate:List.of("-0.01", "0.31", "null", "1e999")){
            fails(400, "service rate must be between 0 and 0.30", admin(json(put("/api/cafe/settings"), good.replace("0.14", rate))));
        }
        for(String logo:List.of("https://evil.test/x.png", "/api/item/image/"+uuid(), "javascript:alert(1)")){
            fails(400, "invalid image", admin(json(put("/api/cafe/settings"), good.replace("\"logo\":null", "\"logo\":\""+logo+"\""))));
        }
        fails(400, "invalid phone number", admin(json(put("/api/cafe/settings"), good.replace("+20 101 111 2222", "call me"))));
        fails(400, "invalid instapay handle", admin(json(put("/api/cafe/settings"), good.replace("balad@instapay", "https://pay.test"))));
        ok(admin(json(put("/api/cafe/settings"), good.replace("\"#A1b2C3\"", "null").replace("0.14", "0.3").replace("\"balad@instapay\"", "\"\"").replace("\"+20 101 111 2222\"", "null"))));
    }
    @Test
    void logo_isKeptWhileUsed_andRemovedAfter() throws Exception{
        byte[] png={(byte)0x89,'P','N','G','\r','\n',0x1A,'\n'};
        String url=read(ok(as(cafe.token(), multipart("/api/item/uploadImage").file(new MockMultipartFile("file", png)))), "$.url");
        String settings="{\"name\":\"X\",\"serviceRate\":0.1,\"logo\":%s}";
        ok(admin(json(put("/api/cafe/settings"), settings.formatted("\""+url+"\""))));
        Integer id=read(ok(admin(json(post("/api/item/addnewItem"), itemJson("Tea", 5, categoryId, null).replace("\"image\":null", "\"image\":\""+url+"\"")))), "$.id");
        ok(admin(json(put("/api/item/updateItem/"+id), itemJson("Tea", 5, categoryId, null))));
        ok(get(url));
        ok(admin(json(put("/api/cafe/settings"), settings.formatted("null"))));
        fails(404, "image not found", get(url));
    }
}
