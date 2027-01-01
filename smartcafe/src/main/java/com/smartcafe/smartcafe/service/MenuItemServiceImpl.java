package com.smartcafe.smartcafe.service;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Pattern;
import com.smartcafe.smartcafe.model.Category;
import com.smartcafe.smartcafe.model.MenuImage;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.repository.CategoryRepository;
import com.smartcafe.smartcafe.repository.MenuImageRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import lombok.AllArgsConstructor;
@Service 
@AllArgsConstructor 
public class MenuItemServiceImpl implements  MenuItemService{
    private static final String IMAGE_PATH="/api/item/image/";
    private static final int MAX_IMAGE_BYTES=500000;
    private static final Pattern IMAGE=Pattern.compile("(?i)https?://[^\\s\"<>/]+[^\\s\"<>]*|/api/item/image/[a-z0-9-]+|[\\p{L}\\p{N}_][\\p{L}\\p{N}_ .()-]*\\.[a-z0-9]{1,5}");
    private MenuItemRepository menuItemRepository;
    private CategoryRepository categoryRepository;
    private MenuImageRepository menuImageRepository;
    @Override
    public MenuItem addnewItem(MenuItem menuItem){
        return saveItem(new MenuItem(),menuItem);
    } 
    @Override 
    @Transactional
    public MenuItem updateItem(Integer id,MenuItem menuItem){
        MenuItem target=getActiveItem(id);
        String oldImage=target.getImage();
        MenuItem saved=saveItem(target,menuItem);
        if(oldImage!=null&&oldImage.startsWith(IMAGE_PATH)&&!oldImage.equals(saved.getImage())&&!menuItemRepository.existsByImageAndIdNot(oldImage,id)){
            menuImageRepository.deleteById(oldImage.substring(IMAGE_PATH.length()));
        }
        return saved;
    }
    @Override 
    public MenuItem updateAvailability(Integer id,boolean available){
        MenuItem menuItem=getActiveItem(id);
        menuItem.setAvailable(available);
        return menuItemRepository.save(menuItem);
    }
    @Override 
    public void deleteItem(Integer id){
        MenuItem menuItem=getActiveItem(id);
        menuItem.setArchived(true);
        menuItem.setAvailable(false);
        menuItemRepository.save(menuItem);
    }
    @Override 
    public List<MenuItem> getAllMenuitem (){
        return menuItemRepository.findActive();
    }
    @Override 
    public List<MenuItem>getMenuItemsByCategoryid(Integer categoryid){
        return menuItemRepository.findActiveByCategoryId(categoryid);
    }
    @Override 
    public String saveImage(byte[] data){
        if(data.length>MAX_IMAGE_BYTES){
            throw new RuntimeException("image must be at most 500 KB");
        }
        MenuImage image=new MenuImage();
        image.setContentType(detectContentType(data));
        image.setData(data);
        return IMAGE_PATH+menuImageRepository.save(image).getId();
    }
    @Override 
    public MenuImage getImage(String id){
        return menuImageRepository.findById(id).orElseThrow(()->new RuntimeException("image not found"));
    }
    private MenuItem getActiveItem(Integer id){
        return menuItemRepository.findById(id).filter(m->!Boolean.TRUE.equals(m.getArchived())).orElseThrow(()->new RuntimeException("menu item not found"));
    }
    private MenuItem saveItem(MenuItem target,MenuItem body){
        String name=MenuNames.clean(body.getName());
        String nameAr=MenuNames.cleanArabic(body.getNameAr());
        double price=body.getPrice();
        if(!Double.isFinite(price)||price<=0||price>100000){
            throw new RuntimeException("price must be between 0 and 100000");
        }
        Integer categoryId=body.getCategory()!=null?body.getCategory().getId():null;
        Category category=categoryId==null?null:categoryRepository.findById(categoryId).orElse(null);
        if(category==null||Boolean.TRUE.equals(category.getArchived())){
            throw new RuntimeException("category not found");
        }
        String image=cleanImage(body.getImage());
        target.setName(name);
        target.setNameAr(nameAr);
        target.setPrice(price);
        target.setCategory(category);
        target.setImage(image);
        target.setAvailable(body.isAvailable());
        return menuItemRepository.save(target);
    }
    private String cleanImage(String image){
        if(image==null||image.isBlank()){
            return null;
        }
        String cleaned=image.strip();
        if(cleaned.length()>255||!IMAGE.matcher(cleaned).matches()){
            throw new RuntimeException("invalid image");
        }
        return cleaned;
    }
    private String detectContentType(byte[] data){
        String head=new String(data,0,Math.min(data.length,12),StandardCharsets.ISO_8859_1);
        if(head.startsWith("\u00FF\u00D8\u00FF")){
            return "image/jpeg";
        }
        if(head.startsWith("\u0089PNG\r\n\u001A\n")){
            return "image/png";
        }
        if(head.startsWith("RIFF")&&head.startsWith("WEBP",8)){
            return "image/webp";
        }
        throw new RuntimeException("image must be JPEG, PNG or WebP");
    }
}
