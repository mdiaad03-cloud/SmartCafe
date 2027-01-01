package com.smartcafe.smartcafe.repository;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import com.smartcafe.smartcafe.model.Booking;
public interface BookingRepository extends JpaRepository<Booking,Integer> {
    boolean existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(Integer tableId, LocalDate bookingDate, String status, LocalTime endTime, LocalTime startTime);
    @Query("select b from Booking b left join fetch b.cafeTable order by b.id")
    List<Booking> findAllWithTable();
}
