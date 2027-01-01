package com.smartcafe.smartcafe.controller;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.smartcafe.smartcafe.model.Order;
import com.smartcafe.smartcafe.model.OrderItem;
import com.smartcafe.smartcafe.service.OrderService;
import lombok.AllArgsConstructor;
@RestController
@RequestMapping("/api/orders")
@AllArgsConstructor
public class OrderController {
    private final OrderService orderService;
    @PostMapping("/create/{tableId}")
    public Order createOrder(@PathVariable Integer tableId, @RequestHeader(value="X-Session-Token",required=false) String sessionToken){
        return orderService.createOrder(tableId, sessionToken);
    }
    @GetMapping
    public List<Order> getAllOrders(){
        return orderService.getAllOrders();
    }
    @GetMapping("/{orderId}")
    public Order getOrder(@PathVariable Integer orderId, @RequestHeader(value="X-Session-Token",required=false) String sessionToken){
        return orderService.getOrder(orderId, sessionToken);
    }
    @GetMapping("/{orderId}/items")
    public List<OrderItem> getOrderItems(@PathVariable Integer orderId, @RequestHeader(value="X-Session-Token",required=false) String sessionToken){
        return orderService.getOrderItems(orderId, sessionToken);
    }
    @PutMapping("/{orderId}/status")
    public Order updateOrderStatus(@PathVariable Integer orderId, @RequestParam String status){
        return orderService.updateOrderStatus(orderId, status);
    }
    @PostMapping("/{orderId}/pay")
    public Order payOrder(@PathVariable Integer orderId, @RequestParam String method, @RequestHeader(value="X-Session-Token",required=false) String sessionToken){
        return orderService.payOrder(orderId, method, sessionToken);
    }
    @PutMapping("/{orderId}/confirm-payment")
    public Order confirmPayment(@PathVariable Integer orderId, @RequestParam(required = false) String method){
        return orderService.confirmPayment(orderId, method);
    }
}
