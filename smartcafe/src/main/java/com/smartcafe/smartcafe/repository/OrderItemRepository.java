package com.smartcafe.smartcafe.repository;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import com.smartcafe.smartcafe.dto.ReportItem;
import com.smartcafe.smartcafe.dto.ReportTopItem;
import com.smartcafe.smartcafe.model.OrderItem;
public interface OrderItemRepository extends JpaRepository<OrderItem,Integer>{
    @Query("select i from OrderItem i left join fetch i.menuItem m left join fetch m.category where i.order.id in :orderIds order by i.id")
    List<OrderItem> findByOrderIds(Collection<Integer> orderIds);
    @Query("select new com.smartcafe.smartcafe.dto.ReportTopItem(max(i.id),sum(i.quantity),sum(i.quantity*i.unitPrice)) from OrderItem i where i.order.businessDate between :from and :to and i.order.status<>'CANCELLED' group by i.menuItem.id order by sum(i.quantity) desc,sum(i.quantity*i.unitPrice) desc,max(i.id)")
    List<ReportTopItem> findTop(LocalDate from, LocalDate to, Limit limit);
    @Query("select new com.smartcafe.smartcafe.dto.ReportItem(i.order.id,i.quantity,i.itemName) from OrderItem i where i.order.businessDate=:date order by i.id")
    List<ReportItem> findReport(LocalDate date);
    // Startup only.
    @Query("select i from OrderItem i join fetch i.menuItem where i.itemName is null and i.menuItem.name is not null order by i.id")
    List<OrderItem> findWithoutName(Limit limit);
}
