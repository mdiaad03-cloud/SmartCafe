package com.smartcafe.smartcafe.service;
import java.time.LocalDate;
import java.util.List;
import com.smartcafe.smartcafe.dto.BillView;
import com.smartcafe.smartcafe.dto.OrderView;
public interface OrderService {
    OrderView createOrder(String sessionToken);
    List<OrderView> getOrders(LocalDate date);
    OrderView getOrder(Integer orderId, String sessionToken);
    OrderView updateOrderStatus(Integer orderId, String status, String reason);
    OrderView payOrder(Integer orderId, String method, String sessionToken);
    OrderView confirmPayment(Integer orderId, String method);
    BillView getBill(String sessionToken);
}
