package com.smartcafe.smartcafe.service;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import com.smartcafe.smartcafe.dto.OrderView;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.Order;
import com.smartcafe.smartcafe.model.OrderItem;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CartItemRepository;
import com.smartcafe.smartcafe.repository.OrderItemRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
@ExtendWith(MockitoExtension.class)
public class OrderServiceCafeMethodsTest {
    @Mock
    private OrderRepository orderRepository;
    @Mock
    private OrderItemRepository orderItemRepository;
    @Mock
    private CartItemRepository cartItemRepository;
    @Mock
    private TableSessionService tableSessionService;
    @Mock
    private CafeService cafeService;
    private OrderServiceImpl orderService;
    @BeforeEach
    void setup(){
        // 01:00 on the 11th in Cairo: the business day of the 10th.
        CafeClock cafeClock=new CafeClock(Clock.fixed(Instant.parse("2027-01-10T23:00:00Z"), ZoneOffset.UTC));
        orderService=new OrderServiceImpl(orderRepository, orderItemRepository, cartItemRepository, tableSessionService, cafeService, cafeClock);
    }
    private Order order(int id){
        Order order=new Order();
        order.setId(id);
        order.setStatus("PENDING");
        return order;
    }
    private OrderItem item(Order order){
        OrderItem item=new OrderItem();
        item.setOrder(order);
        item.setItemName("Latte");
        item.setQuantity(1);
        return item;
    }
    @Test
    void getOrders_returnsTheBusinessDayWithItems(){
        Order first=order(1);
        Order second=order(2);
        when(orderRepository.findOpenDay(LocalDate.of(2027, 1, 10), LocalDate.of(2027, 1, 8))).thenReturn(List.of(first, second));
        when(orderItemRepository.findByOrderIds(List.of(1, 2))).thenReturn(List.of(item(second)));
        List<OrderView> result=orderService.getOrders(null);
        assertEquals(List.of(1, 2), result.stream().map(OrderView::id).toList());
        assertEquals(0, result.get(0).items().size());
        assertEquals("Latte", result.get(1).items().get(0).name());
    }
    @Test
    void getOrder_returnsItems_onlyToItsSession(){
        TableSession session=new TableSession();
        session.setId(3);
        TableSession otherSession=new TableSession();
        otherSession.setId(4);
        Order order=order(1);
        order.setTableSession(session);
        when(orderRepository.findById(1)).thenReturn(Optional.of(order));
        when(orderItemRepository.findByOrderIds(List.of(1))).thenReturn(List.of(item(order)));
        when(tableSessionService.getSession("token")).thenReturn(session);
        when(tableSessionService.getSession("other")).thenReturn(otherSession);
        assertEquals(1, orderService.getOrder(1, "token").items().size());
        assertThrows(BusinessException.class, ()->orderService.getOrder(1, "other"));
    }
    @Test
    void updateOrderStatus_updatesToPreparing(){
        Order order=order(1);
        when(orderRepository.findLockedById(1)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv->inv.getArgument(0));
        OrderView result=orderService.updateOrderStatus(1, "PREPARING", null);
        assertEquals("PREPARING", result.status());
        verify(orderRepository).save(order);
    }
    @Test
    void updateOrderStatus_throws_whenInvalidStatus(){
        BusinessException ex=assertThrows(BusinessException.class, ()->orderService.updateOrderStatus(1, "BURNED", null));
        assertEquals("invalid status", ex.getMessage());
        verify(orderRepository, never()).save(any());
    }
}
