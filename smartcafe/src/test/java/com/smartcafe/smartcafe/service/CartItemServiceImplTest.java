package com.smartcafe.smartcafe.service;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import com.smartcafe.smartcafe.dto.CartItemPayload;
import com.smartcafe.smartcafe.dto.CartItemView;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.CartItem;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CartItemRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
@ExtendWith(MockitoExtension.class)
public class CartItemServiceImplTest {
    @Mock
    private CartItemRepository cartItemRepository;
    @Mock
    private MenuItemRepository menuItemRepository;
    @Mock
    private TableSessionService tableSessionService;
    @InjectMocks
    private CartItemServiceImpl cartItemService;
    private TableSession session(int id){
        TableSession tableSession=new TableSession();
        tableSession.setId(id);
        tableSession.setStatus("ACTIVE");
        return tableSession;
    }
    private MenuItem latte(){
        MenuItem menuItem=new MenuItem();
        menuItem.setId(2);
        menuItem.setName("Latte");
        menuItem.setPrice(45.5);
        menuItem.setAvailable(true);
        return menuItem;
    }
    @Test
    void addCartItem_savesItem_whenSessionIsActive(){
        TableSession tableSession=session(1);
        MenuItem menuItem=latte();
        when(tableSessionService.lockActiveSession("token")).thenReturn(tableSession);
        when(menuItemRepository.findById(2)).thenReturn(Optional.of(menuItem));
        when(cartItemRepository.save(any(CartItem.class))).thenAnswer(inv->inv.getArgument(0));
        CartItemView result=cartItemService.addCartItem(new CartItemPayload(2, 2, "no sugar", "Ahmed", null), "token");
        assertEquals(2, result.quantity());
        assertEquals("no sugar", result.note());
        assertEquals("Ahmed", result.addedBy());
        assertEquals(45.5, result.unitPrice());
        assertEquals(2, result.menuItem().id());
        ArgumentCaptor<CartItem> saved=ArgumentCaptor.forClass(CartItem.class);
        verify(cartItemRepository).save(saved.capture());
        assertEquals(tableSession, saved.getValue().getTableSession());
        assertEquals(menuItem, saved.getValue().getMenuItem());
    }
    @Test
    void addCartItem_rejectsEndedSession(){
        when(tableSessionService.lockActiveSession("token")).thenThrow(new BusinessException("session is not active"));
        BusinessException ex=assertThrows(BusinessException.class, ()->cartItemService.addCartItem(new CartItemPayload(2, 1, null, "Ahmed", null), "token"));
        assertEquals("session is not active", ex.getMessage());
        verify(cartItemRepository, never()).save(any());
    }
    @Test
    void addCartItem_rejectsFullCart(){
        when(tableSessionService.lockActiveSession("token")).thenReturn(session(1));
        when(menuItemRepository.findById(2)).thenReturn(Optional.of(latte()));
        when(cartItemRepository.countByTableSessionId(1)).thenReturn(100L);
        BusinessException ex=assertThrows(BusinessException.class, ()->cartItemService.addCartItem(new CartItemPayload(2, 1, null, "Ahmed", null), "token"));
        assertEquals("cart is full", ex.getMessage());
        verify(cartItemRepository, never()).save(any());
    }
    @Test
    void getCart_returnsSessionItems(){
        CartItem item=new CartItem();
        item.setMenuItem(latte());
        when(tableSessionService.getSession("token")).thenReturn(session(1));
        when(cartItemRepository.findByTableSessionId(1)).thenReturn(List.of(item));
        List<CartItemView> result=cartItemService.getCart("token");
        assertEquals(1, result.size());
        // A line from before the upgrade has no saved price, so it shows the menu price.
        assertEquals(45.5, result.get(0).unitPrice());
    }
    @Test
    void removeItem_deletesOnlyFromItsOwnSession(){
        CartItem cartItem=new CartItem();
        cartItem.setTableSession(session(1));
        when(cartItemRepository.findById(5)).thenReturn(Optional.of(cartItem));
        when(tableSessionService.lockActiveSession("other")).thenReturn(session(2));
        when(tableSessionService.lockActiveSession("token")).thenReturn(session(1));
        BusinessException ex=assertThrows(BusinessException.class, ()->cartItemService.removeItem(5, "other"));
        assertEquals("This table session is not yours", ex.getMessage());
        verify(cartItemRepository, never()).delete(any());
        cartItemService.removeItem(5, "token");
        verify(cartItemRepository).delete(cartItem);
    }
}
