package com.smartcafe.smartcafe.service;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import com.smartcafe.smartcafe.model.CartItem;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CartItemRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import com.smartcafe.smartcafe.repository.TableSessionRepository;
@ExtendWith(MockitoExtension.class)
public class CartItemServiceImplTest {
    @Mock
    private CartItemRepository cartItemRepository;
    @Mock
    private TableSessionRepository tableSessionRepository;
    @Mock
    private MenuItemRepository menuItemRepository;
    @Mock
    private TableSessionService tableSessionService;
    @InjectMocks
    private CartItemServiceImpl cartItemService;
    @Test
    void addCartItem_savesItem_whenSessionIsActive(){
        TableSession tableSession=new TableSession();
        tableSession.setId(1);
        tableSession.setStatus("ACTIVE");
        MenuItem menuItem=new MenuItem();
        menuItem.setId(2);
        menuItem.setPrice(45.5);
        menuItem.setAvailable(true);
        when(tableSessionRepository.findById(1)).thenReturn(Optional.of(tableSession));
        when(menuItemRepository.findById(2)).thenReturn(Optional.of(menuItem));
        when(cartItemRepository.save(any(CartItem.class))).thenAnswer(inv->inv.getArgument(0));
        CartItem result=cartItemService.addCartItem(1, 2, 2, "no sugar", "Ahmed", "token");
        assertEquals(2, result.getQuantity());
        assertEquals("no sugar", result.getNote());
        assertEquals("Ahmed", result.getAddedBy());
        assertEquals(tableSession, result.getTableSession());
        assertEquals(menuItem, result.getMenuItem());
        verify(tableSessionService).checkSessionAccess(tableSession, "token");
        verify(cartItemRepository).save(any(CartItem.class));
    }
    @Test
    void addCartItem_rejectsEndedSession(){
        TableSession tableSession=new TableSession();
        tableSession.setId(1);
        tableSession.setStatus("ENDED");
        when(tableSessionRepository.findById(1)).thenReturn(Optional.of(tableSession));
        RuntimeException ex=assertThrows(RuntimeException.class, ()->cartItemService.addCartItem(1, 2, 1, null, "Ahmed", "token"));
        assertEquals("session is not active", ex.getMessage());
        verify(cartItemRepository, never()).save(any());
    }
    @Test
    void getCart_returnsSessionItems(){
        List<CartItem> items=List.of(new CartItem());
        when(cartItemRepository.findByTableSessionId(1)).thenReturn(items);
        List<CartItem> result=cartItemService.getCart(1, "token");
        assertEquals(1, result.size());
    }
    @Test
    void removeItem_deletesById(){
        TableSession tableSession=new TableSession();
        CartItem cartItem=new CartItem();
        cartItem.setTableSession(tableSession);
        when(cartItemRepository.findById(5)).thenReturn(Optional.of(cartItem));
        cartItemService.removeItem(5, "token");
        verify(tableSessionService).checkSessionAccess(tableSession, "token");
        verify(cartItemRepository).deleteById(5);
    }
}