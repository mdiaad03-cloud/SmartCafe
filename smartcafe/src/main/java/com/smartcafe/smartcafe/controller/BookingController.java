package com.smartcafe.smartcafe.controller;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.HexFormat;
import java.util.List;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import com.smartcafe.smartcafe.model.Booking;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.service.BookingService;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {
    private final BookingService bookingService;

    @Value("${app.jwt.secret:smartcafe-local-dev-jwt-secret-key-min-32-chars!}")
    private String jwtSecret;

    public record TableRef(Integer id) {}
    public record CreateBookingPayload(
        String customerName,
        String phone,
        LocalDate bookingDate,
        LocalTime startTime,
        LocalTime endTime,
        int partySize,
        String status,
        TableRef cafeTable
    ) {}

    private String computeCancelToken(Booking b) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(jwtSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String payload = "booking-cancel:" + b.getId() + ":" + (b.getPhone() != null ? b.getPhone() : "");
            return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("Failed to compute cancel token", e);
        }
    }

    private boolean canCancel(Booking b, String cancelToken) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()))) {
            return true;
        }
        if (cancelToken == null || cancelToken.isBlank()) {
            return false;
        }
        return MessageDigest.isEqual(
            computeCancelToken(b).getBytes(StandardCharsets.UTF_8),
            cancelToken.getBytes(StandardCharsets.UTF_8)
        );
    }

    @PostMapping
    public Booking createBookingFromPayload(@RequestBody CreateBookingPayload payload) {
        Integer tableId = (payload.cafeTable() != null) ? payload.cafeTable().id() : null;
        if (tableId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please select a table");
        }
        Booking booking = new Booking();
        booking.setCustomerName(payload.customerName());
        booking.setPhone(payload.phone());
        booking.setBookingDate(payload.bookingDate());
        booking.setStartTime(payload.startTime());
        booking.setEndTime(payload.endTime());
        booking.setPartySize(payload.partySize());
        booking.setStatus(payload.status());
        Booking saved = bookingService.createBooking(tableId, booking);
        saved.setCancelToken(computeCancelToken(saved));
        return saved;
    }

    @PostMapping("/create/{tableId}")
    public Booking createBooking(@PathVariable Integer tableId, @RequestBody Booking booking) {
        booking.setId(null);
        Booking saved = bookingService.createBooking(tableId, booking);
        saved.setCancelToken(computeCancelToken(saved));
        return saved;
    }

    @GetMapping
    public List<Booking> getAllBookings() {
        return bookingService.getAllBookings();
    }

    @PutMapping("/{id}/cancel")
    public Booking cancelBooking(@PathVariable Integer id, @RequestParam(required = false) String cancelToken) {
        Booking target = bookingService.getAllBookings().stream()
            .filter(x -> id.equals(x.getId()))
            .findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));
        if (!canCancel(target, cancelToken)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to cancel this booking");
        }
        return bookingService.cancelBooking(id);
    }

    @PutMapping("/{id}/status")
    public Booking updateBookingStatus(
        @PathVariable Integer id,
        @RequestParam String status,
        @RequestParam(required = false) String cancelToken
    ) {
        if (!"CANCELLED".equalsIgnoreCase(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid booking status");
        }
        return cancelBooking(id, cancelToken);
    }

    @GetMapping("/available-tables")
    public List<CafeTable> getAvailableTables(@RequestParam LocalDate date, @RequestParam LocalTime startTime, @RequestParam LocalTime endTime, @RequestParam int partySize) {
        return bookingService.getAvailableTables(date, startTime, endTime, partySize);
    }
}
