package com.smartcafe.smartcafe.controller;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.smartcafe.smartcafe.config.RateLimit;
import com.smartcafe.smartcafe.config.RateLimited;
import com.smartcafe.smartcafe.dto.TableView;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.Booking;
import com.smartcafe.smartcafe.service.BookingService;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {
    private final BookingService bookingService;

    public record TableRef(Integer id) {}
    public record CreateBookingPayload(
        String customerName,
        String phone,
        LocalDate bookingDate,
        LocalTime startTime,
        LocalTime endTime,
        Integer partySize,
        TableRef cafeTable
    ) {}

    @RateLimited(RateLimit.BOOKING)
    @PostMapping
    public Booking createBookingFromPayload(@RequestBody CreateBookingPayload payload) {
        Integer tableId = (payload.cafeTable() != null) ? payload.cafeTable().id() : null;
        if (tableId == null) {
            throw new BusinessException("Please select a table");
        }
        Booking booking = new Booking();
        booking.setCustomerName(payload.customerName());
        booking.setPhone(payload.phone());
        booking.setBookingDate(payload.bookingDate());
        booking.setStartTime(payload.startTime());
        booking.setEndTime(payload.endTime());
        booking.setPartySize(payload.partySize() != null ? payload.partySize() : 0);
        return bookingService.createBooking(tableId, booking);
    }

    @GetMapping
    public List<Booking> getAllBookings() {
        return bookingService.getAllBookings();
    }

    @PutMapping("/{id}/cancel")
    public Booking cancelBooking(@PathVariable Integer id, @RequestParam(required = false) String cancelToken) {
        return bookingService.cancelBooking(id, cancelToken);
    }

    @PutMapping("/{id}/status")
    public Booking updateBookingStatus(
        @PathVariable Integer id,
        @RequestParam String status,
        @RequestParam(required = false) String cancelToken
    ) {
        if (!"CANCELLED".equalsIgnoreCase(status)) {
            throw new BusinessException("Invalid booking status");
        }
        return cancelBooking(id, cancelToken);
    }

    @GetMapping("/available-tables")
    public List<TableView> getAvailableTables(@RequestParam LocalDate date, @RequestParam LocalTime startTime, @RequestParam LocalTime endTime, @RequestParam int partySize) {
        return bookingService.getAvailableTables(date, startTime, endTime, partySize);
    }
}
