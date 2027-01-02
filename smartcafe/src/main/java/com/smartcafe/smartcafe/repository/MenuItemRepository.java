package com.smartcafe.smartcafe.repository;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import com.smartcafe.smartcafe.model.MenuItem;
public interface MenuItemRepository extends JpaRepository<MenuItem,Integer> {
    @Query("select m from MenuItem m left join fetch m.category where m.archived is null or m.archived=false order by m.id")
    List<MenuItem> findActive();
    @Query("select m from MenuItem m left join fetch m.category where m.category.id=:categoryid and (m.archived is null or m.archived=false) order by m.id")
    List<MenuItem> findActiveByCategoryId(Integer categoryid);
    List<MenuItem> findByNameArIsNull();
    boolean existsByImage(String image);
}
