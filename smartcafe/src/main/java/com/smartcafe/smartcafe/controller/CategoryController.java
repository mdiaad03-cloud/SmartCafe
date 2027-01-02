package com.smartcafe.smartcafe.controller;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController; 
import com.smartcafe.smartcafe.model.Category;
import com.smartcafe.smartcafe.service.CategoryService;
import lombok.AllArgsConstructor;
import java.util.*;
@AllArgsConstructor 
@RestController 
@RequestMapping ("api/category")
public class CategoryController {
    private CategoryService categoryService;
    @GetMapping("/getAllCategories")
    public List<Category> getAllCategories(){
        return categoryService.getAllCategories();
    }
    @PostMapping ("/addCategory")
    public Category addCategory(@RequestBody Category category){
        return categoryService.addCategory(category);
    }
    @PutMapping ("/updateCategory/{id}")
    public Category updateCategory(@PathVariable Integer id,@RequestBody Category category){
        return categoryService.updateCategory(id,category);
    }
    @DeleteMapping ("/deleteCategory/{id}")
    public void deleteCategory(@PathVariable Integer id){
        categoryService.deleteCategory(id);
    }
    
}
