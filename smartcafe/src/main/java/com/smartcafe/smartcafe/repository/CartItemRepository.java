package com.smartcafe.smartcafe.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import com.smartcafe.smartcafe.model.CartItem;
import java.util.*;
public interface CartItemRepository extends JpaRepository<CartItem,Integer>{
    @Query("select c from CartItem c left join fetch c.menuItem m left join fetch m.category where c.tableSession.id=:sessionid order by c.id")
    List<CartItem>findByTableSessionId(Integer sessionid); 
    long countByTableSessionId(Integer sessionid);
}
