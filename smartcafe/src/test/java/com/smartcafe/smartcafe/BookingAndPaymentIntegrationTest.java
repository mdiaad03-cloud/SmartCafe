package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.model.Order;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
@SpringBootTest
@TestPropertySource(properties={
    "spring.datasource.url=jdbc:h2:mem:bookingpaytestdb;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop"
})
public class BookingAndPaymentIntegrationTest {
    @Autowired
    private WebApplicationContext webApplicationContext;
    @Autowired
    private CafeTableRepository cafeTableRepository;
    @Autowired
    private OrderRepository orderRepository;
    private MockMvc mockMvc;
    @BeforeEach
    void setup(){
        mockMvc=MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
    }
    @Test
    void tables_booking_and_mockPayment_endpoints() throws Exception{
        CafeTable table=new CafeTable();
        table.setNumber(4);
        table.setSeats(4);
        table.setStatus("AVAILABLE");
        table=cafeTableRepository.save(table);
        mockMvc.perform(get("/api/tables"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))));
        mockMvc.perform(get("/api/tables/invalid-qr-token"))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.error").value("Table not found"));
        String bookingJson="{\"customerName\":\"Mohamed\",\"phone\":\"01000000000\",\"bookingDate\":\"2026-12-01\",\"startTime\":\"18:00:00\",\"endTime\":\"20:00:00\",\"partySize\":3}";
        String created=mockMvc.perform(post("/api/bookings/create/"+table.getId())
                .contentType(MediaType.APPLICATION_JSON)
                .content(bookingJson))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CONFIRMED"))
            .andReturn().getResponse().getContentAsString();
        String bookingId=created.replaceAll(".*\"id\":(\\d+).*", "$1");
        mockMvc.perform(put("/api/bookings/"+bookingId+"/cancel"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CANCELLED"));
        Order order=new Order();
        order.setTotal(150.0);
        order.setStatus("PENDING");
        order=orderRepository.save(order);
        mockMvc.perform(post("/api/orders/"+order.getId()+"/pay")
                .param("method", "InstaPay"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("PAID"))
            .andExpect(jsonPath("$.paymentMethod").value("InstaPay"));
    }
}
