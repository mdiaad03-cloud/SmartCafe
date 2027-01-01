package com.smartcafe.smartcafe.service;
import com.smartcafe.smartcafe.model.Category;
import java.util.*;
public interface CategoryService {
    Category addCategory(Category category);
    Category updateCategory(Integer id,Category category);
    void deleteCategory(Integer id);
    List <Category> getAllCategories();
    
}
