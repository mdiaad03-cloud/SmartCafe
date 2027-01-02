package com.smartcafe.smartcafe.controller;
import java.time.LocalDate;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.smartcafe.smartcafe.config.RateLimit;
import com.smartcafe.smartcafe.config.RateLimited;
import com.smartcafe.smartcafe.dto.OrderView;
import com.smartcafe.smartcafe.service.OrderService;
import lombok.AllArgsConstructor;
@RestController
@RequestMapping("/api/orders")
@AllArgsConstructor
public class OrderController {
    private final OrderService orderService;
    @RateLimited(RateLimit.ORDER)
    @PostMapping
    public OrderView createOrder(@RequestHeader(value="X-Session-Token",required=false) String sessionToken){
        return orderService.createOrder(sessionToken);
    }
    @GetMapping
    public List<OrderView> getOrders(@RequestParam(required=false) LocalDate date){
        return orderService.getOrders(date);
    }
    @GetMapping("/{orderId}")
    public OrderView getOrder(@PathVariable Integer orderId, @RequestHeader(value="X-Session-Token",required=false) String sessionToken){
        return orderService.getOrder(orderId, sessionToken);
    }
    @PutMapping("/{orderId}/status")
    public OrderView updateOrderStatus(@PathVariable Integer orderId, @RequestParam String status, @RequestParam(required=false) String reason){
        return orderService.updateOrderStatus(orderId, status, reason);
    }
    @PostMapping("/{orderId}/pay")
    public OrderView payOrder(@PathVariable Integer orderId, @RequestParam String method, @RequestHeader(value="X-Session-Token",required=false) String sessionToken){
        return orderService.payOrder(orderId, method, sessionToken);
    }
    @PutMapping("/{orderId}/confirm-payment")
    public OrderView confirmPayment(@PathVariable Integer orderId, @RequestParam(required = false) String method){
        return orderService.confirmPayment(orderId, method);
    }
}
