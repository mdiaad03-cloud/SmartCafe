package com.smartcafe.smartcafe.service;
import org.springframework.stereotype.Service;
import com.smartcafe.smartcafe.model.CartItem;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CartItemRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import com.smartcafe.smartcafe.repository.TableSessionRepository;
import lombok.AllArgsConstructor;
import java.util.*;
@Service 
@AllArgsConstructor 
public class CartItemServiceImpl implements CartItemService{
    private final CartItemRepository cartItemRepository;
    private final TableSessionRepository tableSessionRepository;
    private final MenuItemRepository menuItemRepository;
    private final TableSessionService tableSessionService;
    @Override 
    public CartItem addCartItem(Integer sessionId,Integer menuItemId ,int quantity ,String note,String addedBy,String sessionToken){
        TableSession tableSession= tableSessionRepository.findById(sessionId).orElse(null);
        tableSessionService.checkSessionAccess(tableSession, sessionToken);
        if(tableSession==null){
            throw new RuntimeException("session not found");
        }
        if(!"ACTIVE".equals(tableSession.getStatus())){
            throw new RuntimeException("session is not active");
        }
        if(quantity<1||quantity>50){
            throw new RuntimeException("quantity must be between 1 and 50");
        }
        if(note!=null&&note.length()>200){
            throw new RuntimeException("note must be at most 200 characters");
        }
        if(addedBy==null||addedBy.isBlank()){
            throw new RuntimeException("name is required");
        }
        if(addedBy.length()>40){
            throw new RuntimeException("name must be at most 40 characters");
        }
        MenuItem menuItem= menuItemRepository.findById(menuItemId).filter(m->!Boolean.TRUE.equals(m.getArchived())).orElseThrow(()->new RuntimeException("menu item not found"));
        if(!menuItem.isAvailable()){
            throw new RuntimeException(menuItem.getName()+" is sold out");
        }
        CartItem cartItem=new CartItem();
        cartItem.setMenuItem(menuItem);
        cartItem.setAddedBy(addedBy);
        cartItem.setNote(note);
        cartItem.setQuantity(quantity);
        cartItem.setTableSession(tableSession);
        return cartItemRepository.save(cartItem);
    }
    @Override 
    public List<CartItem> getCart(Integer sessionId,String sessionToken){
        tableSessionService.checkSessionAccess(tableSessionRepository.findById(sessionId).orElse(null), sessionToken);
        return cartItemRepository.findByTableSessionId(sessionId);
    }
    @Override 
    public void removeItem(Integer itemId,String sessionToken){
        CartItem cartItem=cartItemRepository.findById(itemId).orElseThrow(()->new RuntimeException("cart item not found"));
        tableSessionService.checkSessionAccess(cartItem.getTableSession(), sessionToken);
        cartItemRepository.deleteById(itemId);;
    }

}