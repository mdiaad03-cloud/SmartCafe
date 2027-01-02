package com.smartcafe.smartcafe.service;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.Category;
import com.smartcafe.smartcafe.model.MenuImage;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.OptionGroup;
import com.smartcafe.smartcafe.repository.CategoryRepository;
import com.smartcafe.smartcafe.repository.MenuImageRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import lombok.AllArgsConstructor;
@Service 
@AllArgsConstructor 
public class MenuItemServiceImpl implements  MenuItemService{
    private static final int MAX_IMAGE_BYTES=500000;
    private static final Pattern IMAGE=Pattern.compile("(?i)https?://[^\\s\"<>/][^\\s\"<>]*|/api/item/image/[a-z0-9-]+|[\\p{L}\\p{N}_][\\p{L}\\p{N}_ .()-]*\\.[a-z0-9]{1,5}");
    private MenuItemRepository menuItemRepository;
    private CategoryRepository categoryRepository;
    private MenuImageRepository menuImageRepository;
    private MenuImages menuImages;
    @Override
    @Transactional
    public MenuItem addnewItem(MenuItem menuItem){
        return saveItem(new MenuItem(),menuItem);
    } 
    @Override 
    @Transactional
    public MenuItem updateItem(Integer id,MenuItem menuItem){
        MenuItem target=getActiveItem(id);
        String oldImage=target.getImage();
        MenuItem saved=saveItem(target,menuItem);
        if(oldImage!=null&&!oldImage.equals(saved.getImage())){
            menuImages.deleteIfUnused(oldImage);
        }
        return saved;
    }
    @Override 
    @Transactional
    public MenuItem updateAvailability(Integer id,boolean available){
        MenuItem menuItem=getActiveItem(id);
        menuItem.setAvailable(available);
        return menuItemRepository.save(menuItem);
    }
    @Override 
    @Transactional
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
    public Map<Integer,Double> getCosts(){
        return menuItemRepository.findActive().stream().filter(m->m.getCost()!=null).collect(Collectors.toMap(MenuItem::getId, MenuItem::getCost));
    }
    @Override 
    public List<MenuItem>getMenuItemsByCategoryid(Integer categoryid){
        return menuItemRepository.findActiveByCategoryId(categoryid);
    }
    @Override 
    @Transactional
    public String saveImage(byte[] data){
        if(data.length>MAX_IMAGE_BYTES){
            throw new BusinessException("image must be at most 500 KB");
        }
        return menuImages.save(detectContentType(data), data);
    }
    @Override 
    public MenuImage getImage(String id){
        return menuImageRepository.findById(id).orElseThrow(()->BusinessException.notFound("image not found"));
    }
    private MenuItem getActiveItem(Integer id){
        return menuItemRepository.findById(id).filter(m->!Boolean.TRUE.equals(m.getArchived())).orElseThrow(()->BusinessException.notFound("menu item not found"));
    }
    private MenuItem saveItem(MenuItem target,MenuItem body){
        String name=Texts.required(body.getName(), 80, "name");
        String nameAr=Texts.optional(body.getNameAr(), 80, "name");
        double price=body.getPrice();
        if(!Double.isFinite(price)||price>100000||Money.of(price).signum()<=0){
            throw new BusinessException("price must be between 0 and 100000");
        }
        Double cost=body.getCost();
        if(cost!=null&&(!Double.isFinite(cost)||cost<0||cost>100000)){
            throw new BusinessException("cost must be between 0 and 100000");
        }
        Integer categoryId=body.getCategory()!=null?body.getCategory().getId():null;
        Category category=categoryId==null?null:categoryRepository.findById(categoryId).orElse(null);
        if(category==null||Boolean.TRUE.equals(category.getArchived())){
            throw BusinessException.notFound("category not found");
        }
        String image=cleanImage(body.getImage());
        if(image!=null&&menuImages.isUploaded(image)&&!image.equals(target.getImage())&&!menuImages.isOwn(image)){
            throw new BusinessException("invalid image");
        }
        // A client that does not send options leaves them as they are.
        List<OptionGroup> options=body.getOptions()==null?target.getOptions():MenuOptions.clean(body.getOptions(), target.getOptions());
        target.setName(name);
        target.setNameAr(nameAr);
        target.setPrice(Money.of(price).doubleValue());
        target.setOptions(options);
        // A client that does not send the cost leaves it as it is. 0 clears it.
        if(cost!=null){
            target.setCost(cost==0?null:Money.of(cost).doubleValue());
        }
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
            throw new BusinessException("invalid image");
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
        throw new BusinessException("image must be JPEG, PNG or WebP");
    }
}
