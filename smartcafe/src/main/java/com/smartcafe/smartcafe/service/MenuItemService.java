package com.smartcafe.smartcafe.service;
import com.smartcafe.smartcafe.model.MenuImage;
import com.smartcafe.smartcafe.model.MenuItem;
import java.util.*;
public interface MenuItemService {
    MenuItem addnewItem(MenuItem menuItem);
    MenuItem updateItem(Integer id,MenuItem menuItem);
    MenuItem updateAvailability(Integer id,boolean available);
    void deleteItem(Integer id);
    String saveImage(byte[] data);
    MenuImage getImage(String id);
    List<MenuItem> getAllMenuitem();
    Map<Integer,Double> getCosts();
    List <MenuItem> getMenuItemsByCategoryid(Integer categoryid);
}
