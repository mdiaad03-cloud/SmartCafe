package com.smartcafe.smartcafe.repository;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.smartcafe.smartcafe.model.SubscriptionPayment;
// Not a tenant entity: only the platform owner's service uses it.
public interface SubscriptionPaymentRepository extends JpaRepository<SubscriptionPayment,Integer> {
    List<SubscriptionPayment> findByCafeIdOrderByIdDesc(Integer cafeId);
}
