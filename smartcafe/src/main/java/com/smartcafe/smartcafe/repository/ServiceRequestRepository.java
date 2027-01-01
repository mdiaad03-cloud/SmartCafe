package com.smartcafe.smartcafe.repository;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import com.smartcafe.smartcafe.model.ServiceRequest;
public interface ServiceRequestRepository extends JpaRepository<ServiceRequest,Integer> {
    @Query("select r from ServiceRequest r left join fetch r.tableSession s left join fetch s.cafeTable where r.status='OPEN' order by r.id")
    List<ServiceRequest> findOpen();
    Optional<ServiceRequest> findFirstByTableSessionIdAndTypeAndStatusOrderById(Integer sessionId, String type, String status);
    List<ServiceRequest> findByTableSessionIdInAndStatus(List<Integer> sessionIds, String status);
}
