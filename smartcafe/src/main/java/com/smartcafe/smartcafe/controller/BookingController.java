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
import com.smartcafe.smartcafe.model.Booking;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.service.BookingService;
import lombok.AllArgsConstructor;
@RestController
@RequestMapping("/api/bookings")
@AllArgsConstructor
public class BookingController {
    private final BookingService bookingService;
    @PostMapping("/create/{tableId}")
    public Booking createBooking(@PathVariable Integer tableId, @RequestBody Booking booking){
        return bookingService.createBooking(tableId, booking);
    }
    @GetMapping
    public List<Booking> getAllBookings(){
        return bookingService.getAllBookings();
    }
    @PutMapping("/{id}/cancel")
    public Booking cancelBooking(@PathVariable Integer id){
        return bookingService.cancelBooking(id);
    }
    @GetMapping("/available-tables")
    public List<CafeTable> getAvailableTables(@RequestParam LocalDate date, @RequestParam LocalTime startTime, @RequestParam LocalTime endTime, @RequestParam int partySize){
        return bookingService.getAvailableTables(date, startTime, endTime, partySize);
    }
}
