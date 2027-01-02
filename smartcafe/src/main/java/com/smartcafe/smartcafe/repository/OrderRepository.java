package com.smartcafe.smartcafe.repository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import com.smartcafe.smartcafe.dto.ReportOrder;
import com.smartcafe.smartcafe.model.Order;
import jakarta.persistence.LockModeType;
public interface OrderRepository extends JpaRepository<Order,Integer>{
    String WITH_TABLE="select o from Order o left join fetch o.tableSession s left join fetch s.cafeTable ";
    // Today plus older orders that still need something: not delivered yet, or delivered and not paid.
    @Query(WITH_TABLE+"where o.businessDate=:today or ((o.businessDate is null or o.businessDate>=:since) and o.status<>'CANCELLED' and (o.status<>'DELIVERED' or o.paymentStatus is null or o.paymentStatus<>'PAID')) order by o.id")
    List<Order> findOpenDay(LocalDate today, LocalDate since);
    @Query(WITH_TABLE+"where o.businessDate=:date order by o.id")
    List<Order> findDay(LocalDate date);
    @Query(WITH_TABLE+"where o.tableSession.id=:sessionId and o.status<>'CANCELLED' order by o.id")
    List<Order> findBill(Integer sessionId);
    @Query("select count(o)>0 from Order o where o.tableSession.id in :sessionIds and o.status<>'CANCELLED' and (o.paymentStatus is null or o.paymentStatus<>'PAID')")
    boolean existsUnpaid(List<Integer> sessionIds);
    @Query("select coalesce(max(o.orderNumber),0) from Order o where o.businessDate=:date")
    int findLastNumber(LocalDate date);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.id=:id")
    Optional<Order> findLockedById(Integer id);
    @Query("select new com.smartcafe.smartcafe.dto.ReportOrder(o.id,o.orderNumber,o.businessDate,o.createdAt,t.number,o.status,o.paymentStatus,o.paymentMethod,o.subtotal,o.serviceAmount,o.total,o.paidBy,o.cancelledBy,o.cancelReason) from Order o left join o.tableSession s left join s.cafeTable t where o.businessDate between :from and :to order by o.businessDate,o.id")
    List<ReportOrder> findReport(LocalDate from, LocalDate to);
    // Startup only.
    @Query("select coalesce(max(o.orderNumber),0) from Order o where o.cafeId=:cafeId and o.businessDate=:date")
    int findLastNumberOfCafe(Integer cafeId, LocalDate date);
    @Query("select o from Order o where o.businessDate is null and o.createdAt is not null order by o.id")
    List<Order> findWithoutBusinessDate(Limit limit);
}
