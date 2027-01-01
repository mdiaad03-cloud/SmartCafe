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
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import com.smartcafe.smartcafe.dto.OrderView;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.model.CartItem;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.Order;
import com.smartcafe.smartcafe.model.OrderItem;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CartItemRepository;
import com.smartcafe.smartcafe.repository.OrderItemRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
@ExtendWith(MockitoExtension.class)
public class OrderServiceImplTest {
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
    private final TableSession tableSession=new TableSession();
    @BeforeEach
    void setup(){
        CafeClock cafeClock=new CafeClock(Clock.fixed(Instant.parse("2027-01-10T12:00:00Z"), ZoneOffset.UTC));
        orderService=new OrderServiceImpl(orderRepository, orderItemRepository, cartItemRepository, tableSessionService, cafeService, cafeClock);
        tableSession.setId(10);
        tableSession.setStatus("ACTIVE");
    }
    private CartItem cartItem(String name,double price,int quantity,String note,String addedBy){
        MenuItem menuItem=new MenuItem();
        menuItem.setName(name);
        menuItem.setPrice(price);
        menuItem.setAvailable(true);
        CartItem item=new CartItem();
        item.setQuantity(quantity);
        item.setNote(note);
        item.setAddedBy(addedBy);
        item.setMenuItem(menuItem);
        item.setTableSession(tableSession);
        return item;
    }
    @Test
    void createOrder_createsOrderAndItemsAndClearsCart(){
        List<CartItem> cartItems=List.of(cartItem("Latte", 45.5, 2, "no sugar", "Ahmed"), cartItem("Tea", 20.0, 1, null, "Sara"));
        Cafe cafe=new Cafe();
        cafe.setServiceRate(0.12);
        when(tableSessionService.lockActiveSession("token")).thenReturn(tableSession);
        when(cafeService.lockCurrentCafe()).thenReturn(cafe);
        when(orderRepository.findLastNumber(LocalDate.of(2027, 1, 10))).thenReturn(6);
        when(cartItemRepository.findByTableSessionId(10)).thenReturn(cartItems);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv->inv.getArgument(0));
        when(orderItemRepository.saveAll(any())).thenAnswer(inv->inv.getArgument(0));
        OrderView result=orderService.createOrder("token");
        assertEquals("PENDING", result.status());
        assertEquals(7, result.number());
        assertEquals(111.0, result.subtotal());
        assertEquals(13.32, result.serviceAmount());
        assertEquals(124.32, result.total());
        assertNotNull(result.createdAt());
        ArgumentCaptor<Order> order=ArgumentCaptor.forClass(Order.class);
        verify(orderRepository).save(order.capture());
        assertEquals(tableSession, order.getValue().getTableSession());
        assertEquals(LocalDate.of(2027, 1, 10), order.getValue().getBusinessDate());
        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<OrderItem>> captor=ArgumentCaptor.forClass(List.class);
        verify(orderItemRepository).saveAll(captor.capture());
        List<OrderItem> savedItems=captor.getValue();
        assertEquals(2, savedItems.size());
        assertEquals(2, savedItems.get(0).getQuantity());
        assertEquals(45.5, savedItems.get(0).getUnitPrice());
        assertEquals("no sugar", savedItems.get(0).getNote());
        assertEquals("Ahmed", savedItems.get(0).getAddedBy());
        assertEquals("Latte", savedItems.get(0).getItemName());
        assertEquals(1, savedItems.get(1).getQuantity());
        assertEquals(20.0, savedItems.get(1).getUnitPrice());
        assertSame(order.getValue(), savedItems.get(1).getOrder());
        verify(cartItemRepository).deleteAll(cartItems);
    }
    @Test
    void createOrder_throws_whenCartIsEmpty(){
        when(tableSessionService.lockActiveSession("token")).thenReturn(tableSession);
        when(cartItemRepository.findByTableSessionId(10)).thenReturn(List.of());
        BusinessException ex=assertThrows(BusinessException.class, ()->orderService.createOrder("token"));
        assertEquals("cart is empty", ex.getMessage());
        verify(orderRepository, never()).save(any());
        verify(cartItemRepository, never()).deleteAll(any());
    }
    @Test
    void createOrder_throws_whenNoActiveSession(){
        when(tableSessionService.lockActiveSession("token")).thenThrow(new BusinessException("session is not active"));
        assertThrows(BusinessException.class, ()->orderService.createOrder("token"));
        verify(orderRepository, never()).save(any());
    }
}
