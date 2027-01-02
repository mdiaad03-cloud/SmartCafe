package com.smartcafe.smartcafe.repository;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.smartcafe.smartcafe.model.SupportEntry;
// Not a tenant entity: only the platform owner's service uses it.
public interface SupportEntryRepository extends JpaRepository<SupportEntry,Integer> {
    List<SupportEntry> findTop5ByCafeIdOrderByIdDesc(Integer cafeId);
}
