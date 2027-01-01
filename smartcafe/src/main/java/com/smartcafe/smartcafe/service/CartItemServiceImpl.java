package com.smartcafe.smartcafe.service;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.dto.CartItemPayload;
import com.smartcafe.smartcafe.dto.CartItemView;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.CartItem;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.OptionChoice;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CartItemRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import lombok.AllArgsConstructor;
import java.util.*;
@Service 
@AllArgsConstructor 
public class CartItemServiceImpl implements CartItemService{
    private static final int MAX_LINES=100;
    private final CartItemRepository cartItemRepository;
    private final MenuItemRepository menuItemRepository;
    private final TableSessionService tableSessionService;
    @Override 
    @Transactional
    public CartItemView addCartItem(CartItemPayload payload,String sessionToken){
        TableSession tableSession=tableSessionService.lockActiveSession(sessionToken);
        int quantity=checkQuantity(payload.quantity()!=null?payload.quantity():0);
        String note=Texts.orNull(Texts.optional(payload.note(), 200, "note"));
        String addedBy=Texts.required(payload.addedBy(), 40, "name");
        Integer menuItemId=payload.menuItemId();
        MenuItem menuItem=Optional.ofNullable(menuItemId).flatMap(menuItemRepository::findById).filter(m->!Boolean.TRUE.equals(m.getArchived())).orElseThrow(()->BusinessException.notFound("menu item not found"));
        if(!menuItem.isAvailable()){
            throw new BusinessException(menuItem.getName()+" is sold out");
        }
        List<OptionChoice> chosen=MenuOptions.choose(menuItem, payload.choiceIds()!=null?payload.choiceIds():List.of());
        if(cartItemRepository.countByTableSessionId(tableSession.getId())>=MAX_LINES){
            throw new BusinessException("cart is full");
        }
        CartItem cartItem=new CartItem();
        cartItem.setMenuItem(menuItem);
        cartItem.setAddedBy(addedBy);
        cartItem.setNote(note);
        cartItem.setQuantity(quantity);
        cartItem.setTableSession(tableSession);
        cartItem.setUnitPrice(MenuOptions.unitPrice(menuItem, chosen).doubleValue());
        cartItem.setChoiceIds(chosen.isEmpty()?null:String.join(",", chosen.stream().map(OptionChoice::id).toList()));
        return toView(cartItemRepository.save(cartItem));
    }
    @Override
    @Transactional
    public CartItemView updateQuantity(Integer itemId,int quantity,String sessionToken){
        CartItem cartItem=getOwnItem(itemId, sessionToken);
        cartItem.setQuantity(checkQuantity(quantity));
        return toView(cartItemRepository.save(cartItem));
    }
    @Override 
    @Transactional(readOnly=true)
    public List<CartItemView> getCart(String sessionToken){
        TableSession tableSession=tableSessionService.getSession(sessionToken);
        return cartItemRepository.findByTableSessionId(tableSession.getId()).stream().map(this::toView).toList();
    }
    @Override 
    @Transactional
    public void removeItem(Integer itemId,String sessionToken){
        cartItemRepository.delete(getOwnItem(itemId, sessionToken));
    }
    private CartItem getOwnItem(Integer itemId,String sessionToken){
        TableSession tableSession=tableSessionService.lockActiveSession(sessionToken);
        CartItem cartItem=cartItemRepository.findById(itemId).orElseThrow(()->BusinessException.notFound("cart item not found"));
        if(cartItem.getTableSession()==null||!tableSession.getId().equals(cartItem.getTableSession().getId())){
            throw BusinessException.forbidden("This table session is not yours");
        }
        return cartItem;
    }
    private int checkQuantity(int quantity){
        if(quantity<1||quantity>50){
            throw new BusinessException("quantity must be between 1 and 50");
        }
        return quantity;
    }
    private CartItemView toView(CartItem cartItem){
        MenuItem m=cartItem.getMenuItem();
        List<OptionChoice> chosen=CartLines.knownChoices(cartItem);
        double unitPrice=cartItem.getUnitPrice()!=null?cartItem.getUnitPrice():MenuOptions.unitPrice(m, chosen).doubleValue();
        return new CartItemView(cartItem.getId(), cartItem.getQuantity(), cartItem.getNote(), cartItem.getAddedBy(), unitPrice, MenuOptions.names(chosen),
            new CartItemView.CartMenuItem(m.getId(), m.getName(), m.getNameAr(), m.getImage(), m.getPrice(), m.isAvailable()&&!Boolean.TRUE.equals(m.getArchived())));
    }
}
