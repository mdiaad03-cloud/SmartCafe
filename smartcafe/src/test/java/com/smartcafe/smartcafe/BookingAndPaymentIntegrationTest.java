package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
public class BookingAndPaymentIntegrationTest extends IntegrationTest {
    private TestCafe cafe;
    private Integer tableId;
    @BeforeEach
    void setup() throws Exception{
        cafe=newCafe();
        tableId=read(ok(inCafeBySlug(get("/api/tables"))), "$[0].id");
    }
    private MockHttpServletRequestBuilder inCafeBySlug(MockHttpServletRequestBuilder request){
        return request.header("X-Cafe", cafe.slug());
    }
    private MockHttpServletRequestBuilder book(String body){
        return inCafeBySlug(json(post("/api/bookings"), body));
    }
    private void bookingFails(int status,String error,String body) throws Exception{
        fails(status, error, book(body));
    }
    private MockHttpServletRequestBuilder available(String start,String end){
        return get("/api/bookings/available-tables").param("date", tomorrow().toString()).param("startTime", start).param("endTime", end).param("partySize", "2");
    }
    @Test
    void tables_booking_and_payment_endpoints() throws Exception{
        fails(404, "Table not found", get("/api/tables/invalid-qr-token"));
        String created=mockMvc.perform(book(bookingJson(tableId, tomorrow(), "18:00:00", "20:00:00", 3)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CONFIRMED"))
            .andExpect(jsonPath("$.cafeTable.number").value(1))
            .andReturn().getResponse().getContentAsString();
        String cancel="/api/bookings/"+read(created, "$.id")+"/cancel";
        String cancelToken=read(created, "$.cancelToken");
        fails(403, "Not allowed to cancel this booking", inCafeBySlug(put(cancel)));
        fails(403, "Not allowed to cancel this booking", inCafeBySlug(put(cancel).param("cancelToken", cancelToken+"0")));
        fails(404, "Booking not found", put(cancel).param("cancelToken", cancelToken));
        mockMvc.perform(inCafeBySlug(put(cancel).param("cancelToken", cancelToken)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CANCELLED"));
        Guest guest=sitAt(cafe, 1);
        Integer orderId=read(order(guest, addItem(cafe, "Latte", 100), 1, "Ahmed"), "$.id");
        mockMvc.perform(as(guest, post("/api/orders/"+orderId+"/pay").param("method", "WALLET")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("REQUESTED"))
            .andExpect(jsonPath("$.paymentMethod").value("WALLET"));
        mockMvc.perform(as(cafe.token(), put("/api/orders/"+orderId+"/confirm-payment")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("PAID"))
            .andExpect(jsonPath("$.paymentMethod").value("WALLET"))
            .andExpect(jsonPath("$.paidBy").value("Owner"));
    }
    @Test
    void manual_table_selection_cancel_token_and_staff_permissions() throws Exception {
        bookingFails(400, "Please select a table", "{\"customerName\":\"Omar\",\"phone\":\"01033334444\",\"bookingDate\":\""+tomorrow()+"\",\"startTime\":\"19:00\",\"endTime\":\"20:30\",\"partySize\":2,\"cafeTable\":null}");
        String created1=mockMvc.perform(book(bookingJson(tableId, tomorrow(), "18:00", "19:30", 2)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CONFIRMED"))
            .andExpect(jsonPath("$.cancelToken").isNotEmpty())
            .andReturn().getResponse().getContentAsString();
        String status1="/api/bookings/"+read(created1, "$.id")+"/status";
        fails(403, "Not allowed to cancel this booking", inCafeBySlug(put(status1).param("status", "CANCELLED")));
        fails(403, "Not allowed to cancel this booking", as(newStaff(cafe, "BARISTA"), put(status1).param("status", "CANCELLED")));
        mockMvc.perform(inCafeBySlug(put(status1).param("status", "CANCELLED").param("cancelToken", (String)read(created1, "$.cancelToken"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CANCELLED"));
        String cashier=newStaff(cafe, "CASHIER");
        for(String token:List.of(cafe.token(), cashier)){
            Integer id=read(ok(book(bookingJson(tableId, tomorrow(), "18:00", "19:30", 2))), "$.id");
            mockMvc.perform(as(token, get("/api/bookings")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].phone", hasItem("01011112222")))
                .andExpect(jsonPath("$[0].cancelToken").isEmpty());
            mockMvc.perform(as(token, put("/api/bookings/"+id+"/status").param("status", "CANCELLED")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));
        }
        mockMvc.perform(inCafeBySlug(get("/api/bookings"))).andExpect(status().isUnauthorized());
    }
    @Test
    void overlappingBooking_isConflict_andAvailableTablesSkipIt() throws Exception{
        ok(book(bookingJson(tableId, tomorrow(), "18:00", "20:00", 2)));
        for(String[] time:List.of(new String[]{"18:00", "20:00"}, new String[]{"19:59", "21:00"}, new String[]{"17:00", "18:01"}, new String[]{"18:30", "19:00"})){
            bookingFails(409, "Table already booked for this time", bookingJson(tableId, tomorrow(), time[0], time[1], 2));
        }
        ok(book(bookingJson(tableId, tomorrow(), "20:00", "21:00", 2)));
        mockMvc.perform(inCafeBySlug(available("19:00", "19:30"))).andExpect(status().isOk()).andExpect(jsonPath("$[*].number", contains(2, 3, 4)));
        mockMvc.perform(inCafeBySlug(available("21:00", "22:00"))).andExpect(status().isOk()).andExpect(jsonPath("$[*].number", contains(1, 2, 3, 4)));
        fails(404, "cafe not found", available("19:00", "19:30"));
    }
    @Test
    void booking_validation() throws Exception{
        String good=bookingJson(tableId, tomorrow(), "18:00", "20:00", 2);
        for(String phone:List.of("", "1234567", "0101111222a", "(((((((((", "+20 10 1111 2222 3333 44", "01011112222<b>")){
            bookingFails(400, "invalid phone number", good.replace("01011112222", phone));
        }
        bookingFails(400, "name is required", good.replace("Sara", " "));
        bookingFails(400, "name must be at most 80 characters", good.replace("Sara", "x".repeat(81)));
        bookingFails(400, "Invalid booking time range", bookingJson(tableId, tomorrow(), "20:00", "18:00", 2));
        bookingFails(400, "Invalid booking time range", bookingJson(tableId, tomorrow(), "18:00", "18:00", 2));
        bookingFails(400, "Invalid booking time range", good.replace("\"startTime\":\"18:00\",", ""));
        bookingFails(400, "party size must be between 1 and 20", bookingJson(tableId, tomorrow(), "18:00", "20:00", 0));
        bookingFails(400, "party size must be between 1 and 20", bookingJson(tableId, tomorrow(), "18:00", "20:00", 21));
        bookingFails(400, "Party size exceeds table seats", bookingJson(tableId, tomorrow(), "18:00", "20:00", 5));
        bookingFails(400, "invalid request", good.replace(tomorrow().toString(), "soon"));
        bookingFails(400, "invalid request", "{");
        bookingFails(404, "Table not found", bookingJson(999999, tomorrow(), "18:00", "20:00", 2));
    }
    @Test
    void bookingDates_areCairoDays() throws Exception{
        changeCafe(cafe.id(), c->c.setPaidUntil(LocalDate.of(2027, 12, 31)));
        LocalDate today=LocalDate.of(2027, 5, 10);
        clock.set(today.atTime(22, 30));
        ok(book(bookingJson(tableId, today, "23:00", "23:59", 4)));
        ok(book(bookingJson(tableId, today.plusDays(60), "18:00", "20:00", 2)));
        bookingFails(400, "Invalid booking time range", bookingJson(tableId, today, "10:00", "11:00", 4));
        bookingFails(400, "booking date must be within the next 60 days", bookingJson(tableId, today.minusDays(1), "18:00", "20:00", 2));
        bookingFails(400, "booking date must be within the next 60 days", bookingJson(tableId, today.plusDays(61), "18:00", "20:00", 2));
        // 00:30 in Cairo is still yesterday in UTC.
        clock.set(LocalDateTime.of(2027, 5, 11, 0, 30));
        bookingFails(400, "booking date must be within the next 60 days", bookingJson(tableId, today, "18:00", "20:00", 2));
        ok(book(bookingJson(tableId, today.plusDays(61), "18:00", "20:00", 2)));
    }
    @Test
    void disabledBooking_isNotAvailable() throws Exception{
        changeCafe(cafe.id(), c->c.setBookingEnabled(false));
        bookingFails(400, "booking is not available", bookingJson(tableId, tomorrow(), "18:00", "20:00", 2));
        fails(400, "booking is not available", inCafeBySlug(available("19:00", "19:30")));
    }
}
