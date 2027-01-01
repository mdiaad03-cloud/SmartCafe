package com.smartcafe.smartcafe.service;
import java.util.*;
import com.smartcafe.smartcafe.model.CartItem;
public interface CartItemService {
    CartItem addCartItem(Integer sessionId,Integer menuItemId ,int quantity ,String note,String addedBy,String sessionToken);
    List<CartItem>getCart(Integer sessionId,String sessionToken);
    void removeItem(Integer itemId,String sessionToken);
}