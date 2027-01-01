package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.junit.jupiter.api.Test;
public class OrderEndpointsIntegrationTest extends IntegrationTest {
    @Test
    void cafeOrderEndpoints_getAll_getItems_updateStatus() throws Exception{
        TestCafe cafe=newCafe();
        Integer latte=addItem(cafe, "Latte", 45.5);
        Guest guest=sitAt(cafe, 2);
        ok(addToCart(guest, latte, 2, "Ahmed"));
        String orderResponse=mockMvc.perform(as(guest, post("/api/orders")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PENDING"))
            .andExpect(jsonPath("$.createdAt", endsWith("Z")))
            .andExpect(jsonPath("$.number").value(1))
            .andExpect(jsonPath("$.tableNumber").value(2))
            .andReturn().getResponse().getContentAsString();
        Integer orderId=read(orderResponse, "$.id");
        mockMvc.perform(as(cafe.token(), get("/api/orders")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].id").value(orderId))
            .andExpect(jsonPath("$[0].tableId").value(guest.tableId()))
            .andExpect(jsonPath("$[0].tableNumber").value(2))
            .andExpect(jsonPath("$[0].subtotal").value(91.0))
            .andExpect(jsonPath("$[0].serviceAmount").value(10.92))
            .andExpect(jsonPath("$[0].items", hasSize(1)))
            .andExpect(jsonPath("$[0].items[0].note").value("no sugar"))
            .andExpect(jsonPath("$[0].items[0].addedBy").value("Ahmed"))
            .andExpect(jsonPath("$[0].items[0].options", hasSize(0)));
        mockMvc.perform(as(guest, get("/api/orders/"+orderId)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items", hasSize(1)))
            .andExpect(jsonPath("$.items[0].name").value("Latte"))
            .andExpect(jsonPath("$.items[0].nameAr").value("صنف"))
            .andExpect(jsonPath("$.items[0].addedBy").value("Ahmed"))
            .andExpect(jsonPath("$.items[0].quantity").value(2))
            .andExpect(jsonPath("$.items[0].unitPrice").value(45.5));
        mockMvc.perform(as(cafe.token(), put("/api/orders/"+orderId+"/status")
                .param("status", "PREPARING")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PREPARING"));
    }
}
