package com.smartcafe.smartcafe.service;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import com.smartcafe.smartcafe.dto.TableView;
import com.smartcafe.smartcafe.model.Booking;
public interface BookingService {
    Booking createBooking(Integer tableId, Booking booking);
    List<Booking> getAllBookings();
    Booking cancelBooking(Integer id, String cancelToken);
    List<TableView> getAvailableTables(LocalDate date, LocalTime startTime, LocalTime endTime, int partySize);
}
