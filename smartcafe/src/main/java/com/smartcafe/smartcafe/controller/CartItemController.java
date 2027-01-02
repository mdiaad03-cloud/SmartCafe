package com.smartcafe.smartcafe.controller;
import java.util.List;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.smartcafe.smartcafe.dto.CartItemPayload;
import com.smartcafe.smartcafe.dto.CartItemView;
import com.smartcafe.smartcafe.service.CartItemService;
import lombok.AllArgsConstructor;
@RestController
@RequestMapping("/api/cart")
@AllArgsConstructor
public class CartItemController {

    private final CartItemService cartItemService;

    @GetMapping
    public List<CartItemView> getCart(@RequestHeader(value="X-Session-Token",required=false) String sessionToken) {
        return cartItemService.getCart(sessionToken);
    }

    @PostMapping("/items")
    public CartItemView addCartItem(@RequestBody CartItemPayload payload, @RequestHeader(value="X-Session-Token",required=false) String sessionToken) {
        return cartItemService.addCartItem(payload, sessionToken);
    }

    @PutMapping("/items/{itemId}")
    public CartItemView updateQuantity(@PathVariable Integer itemId, @RequestParam int quantity, @RequestHeader(value="X-Session-Token",required=false) String sessionToken) {
        return cartItemService.updateQuantity(itemId, quantity, sessionToken);
    }

    @DeleteMapping("/items/{itemId}")
    public void removeItem(@PathVariable Integer itemId, @RequestHeader(value="X-Session-Token",required=false) String sessionToken) {
        cartItemService.removeItem(itemId, sessionToken);
    }
}
