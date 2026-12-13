package com.smartcafe.smartcafe.repository;
import java.time.LocalDate;
import java.time.LocalTime;
import org.springframework.data.jpa.repository.JpaRepository;
import com.smartcafe.smartcafe.model.Booking;
public interface BookingRepository extends JpaRepository<Booking,Integer> {
    boolean existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(Integer tableId, LocalDate bookingDate, String status, LocalTime endTime, LocalTime startTime);
}
