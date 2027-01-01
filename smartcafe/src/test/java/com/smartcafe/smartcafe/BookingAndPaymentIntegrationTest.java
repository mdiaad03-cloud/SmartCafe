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
import com.jayway.jsonpath.JsonPath;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.model.Order;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
import com.smartcafe.smartcafe.repository.TableSessionRepository;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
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
    @Autowired
    private TableSessionRepository tableSessionRepository;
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
        String bookingId = String.valueOf((Object) JsonPath.read(created, "$.id"));
        String cancelToken = JsonPath.read(created, "$.cancelToken");
        mockMvc.perform(put("/api/bookings/"+bookingId+"/cancel")
                .param("cancelToken", cancelToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CANCELLED"));
        TableSession session=new TableSession();
        session.setCafeTable(table);
        session.setStatus("ACTIVE");
        session=tableSessionRepository.save(session);
        Order order=new Order();
        order.setTableSession(session);
        order.setTotal(150.0);
        order.setStatus("PENDING");
        order=orderRepository.save(order);
        mockMvc.perform(post("/api/orders/"+order.getId()+"/pay")
                .header("X-Session-Token", session.getAccessToken())
                .param("method", "WALLET"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("REQUESTED"))
            .andExpect(jsonPath("$.paymentMethod").value("WALLET"));
        mockMvc.perform(put("/api/orders/"+order.getId()+"/confirm-payment"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("PAID"))
            .andExpect(jsonPath("$.paymentMethod").value("WALLET"));
    }

    @Test
    void manual_table_selection_cancel_token_and_admin_permissions() throws Exception {
        CafeTable table = new CafeTable();
        table.setNumber(9);
        table.setSeats(4);
        table.setStatus("AVAILABLE");
        table = cafeTableRepository.save(table);

        String missingTablePayload = "{\"customerName\":\"Omar\",\"phone\":\"01033334444\",\"bookingDate\":\"2030-07-02\",\"startTime\":\"19:00\",\"endTime\":\"20:30\",\"partySize\":2,\"cafeTable\":null}";
        mockMvc.perform(post("/api/bookings")
                .contentType(MediaType.APPLICATION_JSON)
                .content(missingTablePayload))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error").value("Please select a table"));

        String explicitPayload = "{\"customerName\":\"Sara\",\"phone\":\"01011112222\",\"bookingDate\":\"2030-07-01\",\"startTime\":\"18:00\",\"endTime\":\"19:30\",\"partySize\":2,\"cafeTable\":{\"id\":" + table.getId() + "}}";
        String created1 = mockMvc.perform(post("/api/bookings")
                .contentType(MediaType.APPLICATION_JSON)
                .content(explicitPayload))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CONFIRMED"))
            .andExpect(jsonPath("$.cancelToken").isNotEmpty())
            .andReturn().getResponse().getContentAsString();

        String bookingId1 = String.valueOf((Object) JsonPath.read(created1, "$.id"));
        String cancelToken1 = JsonPath.read(created1, "$.cancelToken");

        SecurityContextHolder.clearContext();
        mockMvc.perform(put("/api/bookings/" + bookingId1 + "/status")
                .param("status", "CANCELLED"))
            .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/bookings/" + bookingId1 + "/status")
                .param("status", "CANCELLED")
                .param("cancelToken", cancelToken1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CANCELLED"));

        String secondPayload = "{\"customerName\":\"Hana\",\"phone\":\"01055556666\",\"bookingDate\":\"2030-07-03\",\"startTime\":\"18:00\",\"endTime\":\"19:30\",\"partySize\":2,\"cafeTable\":{\"id\":" + table.getId() + "}}";
        String created2 = mockMvc.perform(post("/api/bookings")
                .contentType(MediaType.APPLICATION_JSON)
                .content(secondPayload))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        String bookingId2 = String.valueOf((Object) JsonPath.read(created2, "$.id"));

        try {
            SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("admin@smartcafe.com", null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN")))
            );
            mockMvc.perform(get("/api/bookings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].phone", hasItem("01011112222")));
            mockMvc.perform(put("/api/bookings/" + bookingId2 + "/status")
                    .param("status", "CANCELLED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }
}
