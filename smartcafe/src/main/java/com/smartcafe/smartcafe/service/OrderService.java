package com.smartcafe.smartcafe.service;
import java.util.List;
import com.smartcafe.smartcafe.model.Order;
import com.smartcafe.smartcafe.model.OrderItem;
public interface OrderService {
    Order createOrder(Integer tableId, String sessionToken);
    List<Order> getAllOrders();
    Order getOrder(Integer orderId, String sessionToken);
    List<OrderItem> getOrderItems(Integer orderId, String sessionToken);
    Order updateOrderStatus(Integer orderId, String status);
    Order payOrder(Integer orderId, String method, String sessionToken);
    Order confirmPayment(Integer orderId, String method);
}
