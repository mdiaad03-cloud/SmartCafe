package com.smartcafe.smartcafe.repository;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import com.smartcafe.smartcafe.model.Cafe;
import jakarta.persistence.LockModeType;
public interface CafeRepository extends JpaRepository<Cafe,Integer> {
    @Query("select c.id from Cafe c where c.slug=:slug")
    Optional<Integer> findIdBySlug(String slug);
    boolean existsBySlug(String slug);
    boolean existsByIdAndLogo(Integer id, String logo);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Cafe c where c.id=:id")
    Optional<Cafe> findLockedById(Integer id);
}
