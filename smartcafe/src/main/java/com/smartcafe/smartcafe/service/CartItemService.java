package com.smartcafe.smartcafe.service;
import java.util.*;
import com.smartcafe.smartcafe.dto.CartItemPayload;
import com.smartcafe.smartcafe.dto.CartItemView;
public interface CartItemService {
    CartItemView addCartItem(CartItemPayload payload,String sessionToken);
    CartItemView updateQuantity(Integer itemId,int quantity,String sessionToken);
    List<CartItemView>getCart(String sessionToken);
    void removeItem(Integer itemId,String sessionToken);
}
