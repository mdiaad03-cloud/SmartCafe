package com.smartcafe.smartcafe.service;
import java.util.List;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.CartItem;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.OptionChoice;
// Reads the chosen options of a saved cart line against the menu as it is now.
final class CartLines {
    private CartLines(){
    }
    static List<String> choiceIds(CartItem cartItem){
        return cartItem.getChoiceIds()==null?List.of():List.of(cartItem.getChoiceIds().split(","));
    }
    // For showing the cart: options that were removed from the menu are left out.
    static List<OptionChoice> knownChoices(CartItem cartItem){
        List<String> ids=choiceIds(cartItem);
        return cartItem.getMenuItem().getOptions().stream().flatMap(group->group.choices().stream()).filter(choice->ids.contains(choice.id())).toList();
    }
    // For ordering: the line must still follow the menu rules and cost what the guest saw.
    static List<OptionChoice> validChoices(CartItem cartItem){
        MenuItem menuItem=cartItem.getMenuItem();
        List<OptionChoice> chosen;
        try{
            chosen=MenuOptions.choose(menuItem, choiceIds(cartItem));
        }catch(BusinessException e){
            throw changed(menuItem);
        }
        if(cartItem.getUnitPrice()!=null&&Money.of(cartItem.getUnitPrice()).compareTo(MenuOptions.unitPrice(menuItem, chosen))!=0){
            throw changed(menuItem);
        }
        return chosen;
    }
    private static BusinessException changed(MenuItem menuItem){
        return new BusinessException(menuItem.getName()+" changed, please add it again");
    }
}
