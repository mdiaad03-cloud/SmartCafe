package com.smartcafe.smartcafe.service;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.Category;
import com.smartcafe.smartcafe.repository.CategoryRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import lombok.AllArgsConstructor;
import java.util.*;
@AllArgsConstructor 
@Service 
public class CategoryServiceImpl implements CategoryService {
    private final CategoryRepository categoryRepository;
    private final MenuItemRepository menuItemRepository;
    @Override 
    @Transactional
    public Category addCategory(Category category){
        return saveCategory(new Category(),category);
    }
    @Override 
    @Transactional
    public Category updateCategory(Integer id,Category category){
        return saveCategory(getActiveCategory(id),category);
    }
    @Override 
    @Transactional
    public void deleteCategory(Integer id){
        Category category=getActiveCategory(id);
        if(!menuItemRepository.findActiveByCategoryId(id).isEmpty()){
            throw new BusinessException("category has items, move or delete them first");
        }
        category.setArchived(true);
        categoryRepository.save(category);
    }
    @Override 
    public List<Category> getAllCategories(){
        return categoryRepository.findActive();
    }
    private Category getActiveCategory(Integer id){
        return categoryRepository.findById(id).filter(c->!Boolean.TRUE.equals(c.getArchived())).orElseThrow(()->BusinessException.notFound("category not found"));
    }
    private Category saveCategory(Category target,Category body){
        String name=Texts.required(body.getName(), 80, "name");
        String nameAr=Texts.optional(body.getNameAr(), 80, "name");
        for(Category other:categoryRepository.findActive()){
            if(!other.getId().equals(target.getId())&&name.equalsIgnoreCase(other.getName())){
                throw new BusinessException("category already exists");
            }
        }
        target.setName(name);
        target.setNameAr(nameAr);
        return categoryRepository.save(target);
    }
}
