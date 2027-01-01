package com.smartcafe.smartcafe.repository;
import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.model.MenuImage;
// Reading is public because <img> sends no headers, so changes must name the cafe.
public interface MenuImageRepository extends JpaRepository<MenuImage,String> {
    String PATH="/api/item/image/";
    boolean existsByIdAndCafeId(String id, Integer cafeId);
    long countByCafeId(Integer cafeId);
    // Uploads that no menu item and no logo uses. Archived items count as users, because old orders show their photo.
    @Modifying
    @Query("delete from MenuImage i where i.cafeId=:cafeId and i.createdAt<:before and not exists (select m.id from MenuItem m where m.image=concat('"+PATH+"',i.id)) and not exists (select c.id from Cafe c where c.logo=concat('"+PATH+"',i.id))")
    int deleteUnused(Integer cafeId, LocalDateTime before);
    @Modifying
    @Query("delete from MenuImage i where i.id=:id and i.cafeId=:cafeId")
    int deleteByIdAndCafeId(String id, Integer cafeId);
    @Transactional
    @Modifying
    @Query("update MenuImage i set i.cafeId=:cafeId where i.cafeId is null")
    int assignCafe(Integer cafeId);
}
