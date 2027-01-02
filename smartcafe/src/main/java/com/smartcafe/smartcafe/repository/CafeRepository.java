package com.smartcafe.smartcafe.repository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;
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
    @Query("select c from Cafe c where c.whatsapp is not null and c.status='ACTIVE' and (c.messageDate is null or c.messageDate<:day) order by c.id")
    List<Cafe> findDueMessages(LocalDate day);
    // Returns 1 only for the one caller that gets the day.
    @Transactional
    @Modifying
    @Query("update Cafe c set c.messageDate=:day where c.id=:id and (c.messageDate is null or c.messageDate<:day)")
    int claimMessageDay(Integer id, LocalDate day);
}
