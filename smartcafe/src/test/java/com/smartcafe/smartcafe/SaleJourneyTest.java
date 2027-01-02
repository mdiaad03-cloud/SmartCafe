package com.smartcafe.smartcafe;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class SaleJourneyTest extends IntegrationTest {
    @Test void signupThroughQrOrderAndCashSettlement() throws Exception {
        var cafe = newCafe();
        var owner = login(cafe.email(), PASSWORD);
        var cashier = newStaff(cafe,"CASHIER");
        var item = addItem(cafe,"Latte",45.50);
        String qr = qrToken(cafe,1);
        mockMvc.perform(get("/api/tables/"+qr)).andExpect(status().isOk())
            .andExpect(jsonPath("$.cafeSlug").value(cafe.slug()));
        var guest = sitAt(cafe,1);
        var order = order(guest,item,2,"Visitor");
        int id = read(order,"$.id");
        assertEquals(91.0,SaleJourneyTest.<Number>read(order,"$.subtotal").doubleValue());
        var path="/api/orders/"+id;
        mockMvc.perform(as(guest,post(path+"/pay").param("method","CASH")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.paymentStatus").value("REQUESTED"));
        mockMvc.perform(as(guest,put(path+"/confirm-payment"))).andExpect(status().isUnauthorized());
        mockMvc.perform(as(cashier,put(path+"/confirm-payment")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.paymentStatus").value("PAID"));
        mockMvc.perform(as(guest,get(path))).andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("PAID"));
        mockMvc.perform(as(owner,get(path))).andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentMethod").value("CASH"));
    }
}
