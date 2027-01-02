package com.smartcafe.smartcafe.controller;
import java.io.IOException;
import java.time.Duration;
import java.util.*;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import com.smartcafe.smartcafe.config.RateLimit;
import com.smartcafe.smartcafe.config.RateLimited;
import com.smartcafe.smartcafe.model.Category;
import com.smartcafe.smartcafe.model.MenuImage;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.OptionChoice;
import com.smartcafe.smartcafe.model.OptionGroup;
import com.smartcafe.smartcafe.service.MenuItemService;
import lombok.AllArgsConstructor;
@RestController 
@AllArgsConstructor 
@RequestMapping ("/api/item")
public class MenuItemController {
    private MenuItemService menuItemService;
    public record CategoryRef(Integer id){}
    public record ChoicePayload(String id,String name,String nameAr,Double price){
        OptionChoice toChoice(){
            return new OptionChoice(id,name,nameAr,price!=null?price:0);
        }
    }
    public record GroupPayload(String id,String name,String nameAr,Boolean required,Boolean multiple,List<ChoicePayload> choices){
        OptionGroup toGroup(){
            return new OptionGroup(id,name,nameAr,Boolean.TRUE.equals(required),Boolean.TRUE.equals(multiple),choices==null?List.of():choices.stream().filter(Objects::nonNull).map(ChoicePayload::toChoice).toList());
        }
    }
    public record MenuItemPayload(String name,String nameAr,Double price,String image,Boolean available,CategoryRef category,List<GroupPayload> options,Double cost){
        MenuItem toMenuItem(){
            MenuItem menuItem=new MenuItem();
            menuItem.setName(name);
            menuItem.setNameAr(nameAr);
            menuItem.setPrice(price!=null?price:0);
            menuItem.setCost(cost);
            menuItem.setImage(image);
            menuItem.setAvailable(Boolean.TRUE.equals(available));
            menuItem.setOptions(options==null?null:options.stream().filter(Objects::nonNull).map(GroupPayload::toGroup).toList());
            if(category!=null){
                menuItem.setCategory(new Category());
                menuItem.getCategory().setId(category.id());
            }
            return menuItem;
        }
    }
    @PostMapping ("/addnewItem")
    public MenuItem addMenuItem(@RequestBody MenuItemPayload payload){
        return menuItemService.addnewItem(payload.toMenuItem());
    }
    @PutMapping ("/updateItem/{id}")
    public MenuItem updateItem(@PathVariable Integer id,@RequestBody MenuItemPayload payload){
        return menuItemService.updateItem(id,payload.toMenuItem());
    }
    @PutMapping ("/updateAvailability/{id}")
    public MenuItem updateAvailability(@PathVariable Integer id,@RequestParam boolean available){
        return menuItemService.updateAvailability(id,available);
    }
    @DeleteMapping ("/deleteItem/{id}")
    public void deleteItem(@PathVariable Integer id){
        menuItemService.deleteItem(id);
    }
    @RateLimited(RateLimit.UPLOAD)
    @PostMapping ("/uploadImage")
    public Map<String,String> uploadImage(@RequestParam("file") MultipartFile file) throws IOException{
        return Map.of("url",menuItemService.saveImage(file.getBytes()));
    }
    @GetMapping ("/image/{id}")
    public ResponseEntity<byte[]> getImage(@PathVariable String id){
        MenuImage image=menuItemService.getImage(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(image.getContentType()))
                .header("X-Content-Type-Options","nosniff")
                .header("Content-Security-Policy","default-src 'none'; sandbox")
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .body(image.getData());
    }
    @GetMapping("/costs")
    public Map<Integer,Double> getCosts(){
        return menuItemService.getCosts();
    }
    @GetMapping("/getAllCategories")
    public List<MenuItem> gMenuItems(){
        return menuItemService.getAllMenuitem();
    }
    @GetMapping ("category/{categoryid}")
    public List<MenuItem> getMenuItemsByCategoryid(@PathVariable  Integer categoryid){
        return menuItemService.getMenuItemsByCategoryid(categoryid);
    }
    
}
