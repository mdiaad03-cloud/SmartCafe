package com.smartcafe.smartcafe.repository;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import com.smartcafe.smartcafe.model.Category;
public interface CategoryRepository extends JpaRepository<Category,Integer> {
    @Query("select c from Category c where c.archived is null or c.archived=false order by c.id")
    List<Category> findActive();
    List<Category> findByNameArIsNull();
}
