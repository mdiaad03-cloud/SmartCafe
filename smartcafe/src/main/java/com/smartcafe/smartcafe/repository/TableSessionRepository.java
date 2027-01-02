package com.smartcafe.smartcafe.repository;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import com.smartcafe.smartcafe.model.TableSession;
import jakarta.persistence.LockModeType;
public interface TableSessionRepository extends JpaRepository<TableSession, Integer> {
     List<TableSession> findByCafeTableIdAndStatusOrderByIdDesc(Integer tableid, String status);
     boolean existsByCafeTableIdAndStatus(Integer tableid, String status);
     @Query("select s from TableSession s left join fetch s.cafeTable where s.accessToken=:token")
     Optional<TableSession> findByAccessToken(String token);
     // The row lock makes cart changes, order creation and session end of one table wait for each other.
     @Lock(LockModeType.PESSIMISTIC_WRITE)
     @Query("select s from TableSession s where s.accessToken=:token")
     Optional<TableSession> findLockedByAccessToken(String token);
     @Lock(LockModeType.PESSIMISTIC_WRITE)
     @Query("select s from TableSession s where s.cafeTable.id=:tableId and s.status='ACTIVE' order by s.id")
     List<TableSession> findLockedActive(Integer tableId);
     @Query("select s from TableSession s join fetch s.cafeTable where s.status='ACTIVE' order by s.id")
     List<TableSession> findAllActive();
     // TenantLookup only.
     @Query("select s.cafeId from TableSession s where s.accessToken=:token")
     Optional<Integer> findCafeIdByAccessToken(String token);
}
