package com.smartcafe.smartcafe.repository;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import com.smartcafe.smartcafe.model.CafeTable;
import jakarta.persistence.LockModeType;
public interface CafeTableRepository  extends JpaRepository<CafeTable,Integer>{
    String ACTIVE=" (t.archived is null or t.archived=false) ";
    @Query("select t from CafeTable t where t.qrToken=:qrToken and"+ACTIVE)
    Optional<CafeTable> findByQrToken(String qrToken);
    @Query("select t from CafeTable t where"+ACTIVE+"order by t.number,t.id")
    List<CafeTable> findActive();
    @Query("select t from CafeTable t where t.seats>=:seats and"+ACTIVE+"order by t.number,t.id")
    List<CafeTable> findActiveWithSeats(int seats);
    @Query("select count(t) from CafeTable t where"+ACTIVE)
    long countActive();
    @Query("select count(t)>0 from CafeTable t where t.number=:number and t.id<>:exceptId and"+ACTIVE)
    boolean existsActiveNumber(int number,Integer exceptId);
    // The row lock makes session start, session end and booking of one table wait for each other.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from CafeTable t where t.qrToken=:qrToken and"+ACTIVE)
    Optional<CafeTable> findLockedByQrToken(String qrToken);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from CafeTable t where t.id=:id and"+ACTIVE)
    Optional<CafeTable> findLockedById(Integer id);
    // TenantLookup only.
    @Query("select t.cafeId from CafeTable t where t.qrToken=:qrToken")
    Optional<Integer> findCafeIdByQrToken(String qrToken);
}
