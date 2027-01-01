package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.junit.jupiter.api.Test;
public class SmartCafeFlowIntegrationTest extends IntegrationTest {
    @Test
    void fullFlow_startSession_addCartItems_createOrder_clearsCart() throws Exception{
        TestCafe cafe=newCafe();
        Integer categoryId=addCategory(cafe);
        Integer latte=addItem(cafe, categoryId, "Latte", 45.5, null);
        Integer tea=addItem(cafe, categoryId, "Tea", 20.0, null);
        String session=ok(post("/api/session/start/"+qrToken(cafe, 1)));
        Guest guest=new Guest(read(session, "$.id"), read(session, "$.tableId"), read(session, "$.tableNumber"), read(session, "$.sessionToken"));
        mockMvc.perform(get("/api/tables").header("X-Cafe", cafe.slug()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(4)))
            .andExpect(jsonPath("$[0].status").value("OCCUPIED"))
            .andExpect(jsonPath("$[1].status").value("AVAILABLE"));
        mockMvc.perform(addToCart(guest, latte, 2, "Ahmed"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.quantity").value(2));
        mockMvc.perform(addToCart(guest, tea, 1, "Sara"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.quantity").value(1));
        mockMvc.perform(as(guest, get("/api/cart")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(2)));
        // 2 x 45.5 + 20 = 111, and 12% of it is 13.32.
        mockMvc.perform(as(guest, post("/api/orders")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PENDING"))
            .andExpect(jsonPath("$.subtotal").value(111.0))
            .andExpect(jsonPath("$.serviceAmount").value(13.32))
            .andExpect(jsonPath("$.total").value(124.32));
        mockMvc.perform(as(guest, get("/api/cart")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(0)));
    }
}
