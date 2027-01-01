package com.smartcafe.smartcafe.service;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.model.CartItem;
import com.smartcafe.smartcafe.model.Order;
import com.smartcafe.smartcafe.model.OrderItem;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CartItemRepository;
import com.smartcafe.smartcafe.repository.OrderItemRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
import com.smartcafe.smartcafe.repository.TableSessionRepository;
import lombok.AllArgsConstructor;
@Service
@AllArgsConstructor
public class OrderServiceImpl implements OrderService{
    private final OrderRepository orderRepository;
    private final TableSessionRepository tableSessionRepository;
    private final OrderItemRepository orderItemRepository;
    private final CartItemRepository cartItemRepository;
    private final TableSessionService tableSessionService;
    @Override
    @Transactional
    public Order createOrder(Integer tableId, String sessionToken){
        TableSession tableSession=tableSessionRepository.findByCafeTableIdAndStatus(tableId, "ACTIVE").orElse(null);
        tableSessionService.checkSessionAccess(tableSession, sessionToken);
        if(tableSession==null){
            throw new RuntimeException("session not found");
        }
        List<CartItem> cartItems=cartItemRepository.findByTableSessionId(tableSession.getId());
        if(cartItems.isEmpty()){
            throw new RuntimeException("cart is empty");
        }
        for(CartItem cartItem:cartItems){
            String name=cartItem.getMenuItem().getName();
            if(!cartItem.getMenuItem().isAvailable()){
                throw new RuntimeException(name+" is sold out, please remove it from the cart");
            }
            if(cartItem.getQuantity()<1){
                throw new RuntimeException(name+" has an invalid quantity, please remove it from the cart");
            }
        }
        double subtotal=0;
        for(CartItem cartItem:cartItems){
            subtotal+=cartItem.getQuantity()*cartItem.getMenuItem().getPrice();
        }
        double total=subtotal+Math.round(subtotal*0.12);
        Order order=new Order();
        order.setTableSession(tableSession);
        order.setStatus("PENDING");
        order.setCreatedAt(LocalDateTime.now(ZoneOffset.UTC));
        order.setTotal(total);
        Order savedOrder=orderRepository.save(order);
        for(CartItem cartItem:cartItems){
            OrderItem orderItem=new OrderItem();
            orderItem.setOrder(savedOrder);
            orderItem.setMenuItem(cartItem.getMenuItem());
            orderItem.setQuantity(cartItem.getQuantity());
            double unitPrice=cartItem.getMenuItem().getPrice();
            orderItem.setUnitPrice(unitPrice);
            orderItem.setNote(cartItem.getNote());
            orderItemRepository.save(orderItem);
        }
        cartItemRepository.deleteAll(cartItems);
        return savedOrder;
    }
    @Override
    public List<Order> getAllOrders(){
        return orderRepository.findAll();
    }
    @Override
    public Order getOrder(Integer orderId, String sessionToken){
        Order order=orderRepository.findById(orderId).orElseThrow(()->new RuntimeException("order not found"));
        tableSessionService.checkSessionAccess(order.getTableSession(), sessionToken);
        return order;
    }
    @Override
    public List<OrderItem> getOrderItems(Integer orderId, String sessionToken){
        getOrder(orderId, sessionToken);
        return orderItemRepository.findByOrderId(orderId);
    }
    @Override
    public Order updateOrderStatus(Integer orderId, String status){
        if(!"PENDING".equals(status) && !"PREPARING".equals(status) && !"READY".equals(status) && !"DELIVERED".equals(status) && !"CANCELLED".equals(status)){
            throw new RuntimeException("invalid status");
        }
        Order order=orderRepository.findById(orderId).orElseThrow(()->new RuntimeException("order not found"));
        if("CANCELLED".equals(order.getStatus())){
            throw new RuntimeException("order is cancelled");
        }
        if("CANCELLED".equals(status) && "PAID".equals(order.getPaymentStatus())){
            throw new RuntimeException("paid order can not be cancelled");
        }
        if("CANCELLED".equals(status) && "DELIVERED".equals(order.getStatus())){
            throw new RuntimeException("delivered order can not be cancelled");
        }
        order.setStatus(status);
        return orderRepository.save(order);
    }
    @Override
    public Order payOrder(Integer orderId, String method, String sessionToken){
        Order order=getOrder(orderId, sessionToken);
        checkPaymentMethod(method);
        if("PAID".equals(order.getPaymentStatus())){
            throw new RuntimeException("order already paid");
        }
        if("CANCELLED".equals(order.getStatus())){
            throw new RuntimeException("order is cancelled");
        }
        order.setPaymentStatus("REQUESTED");
        order.setPaymentMethod(method);
        return orderRepository.save(order);
    }
    @Override
    public Order confirmPayment(Integer orderId, String method){
        Order order=orderRepository.findById(orderId).orElseThrow(()->new RuntimeException("order not found"));
        if("CANCELLED".equals(order.getStatus())){
            throw new RuntimeException("order is cancelled");
        }
        if("PAID".equals(order.getPaymentStatus())){
            return order;
        }
        if(method!=null){
            checkPaymentMethod(method);
            order.setPaymentMethod(method);
        }else if(order.getPaymentMethod()==null){
            order.setPaymentMethod("CASH");
        }
        order.setPaymentStatus("PAID");
        return orderRepository.save(order);
    }
    private void checkPaymentMethod(String method){
        if(!"CASH".equals(method) && !"CARD".equals(method) && !"WALLET".equals(method)){
            throw new RuntimeException("invalid payment method");
        }
    }
}
