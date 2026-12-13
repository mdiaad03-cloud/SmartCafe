package com.smartcafe.smartcafe.service;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import com.smartcafe.smartcafe.model.Booking;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.repository.BookingRepository;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
@ExtendWith(MockitoExtension.class)
public class BookingServiceImplTest {
    @Mock
    private BookingRepository bookingRepository;
    @Mock
    private CafeTableRepository cafeTableRepository;
    @InjectMocks
    private BookingServiceImpl bookingService;
    @Test
    void createBooking_setsTableAndConfirmedStatus(){
        CafeTable table=new CafeTable();
        table.setId(1);
        table.setNumber(4);
        table.setSeats(4);
        Booking booking=new Booking();
        booking.setCustomerName("Mohamed");
        booking.setPartySize(2);
        booking.setBookingDate(LocalDate.of(2026, 11, 28));
        booking.setStartTime(LocalTime.of(18, 0));
        booking.setEndTime(LocalTime.of(20, 0));
        when(cafeTableRepository.findById(1)).thenReturn(Optional.of(table));
        when(bookingRepository.existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(1, booking.getBookingDate(), "CONFIRMED", booking.getEndTime(), booking.getStartTime())).thenReturn(false);
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv->inv.getArgument(0));
        Booking result=bookingService.createBooking(1, booking);
        assertEquals("CONFIRMED", result.getStatus());
        assertEquals(table, result.getCafeTable());
        verify(bookingRepository).save(booking);
    }
    @Test
    void createBooking_throws_whenPartySizeExceedsSeats(){
        CafeTable table=new CafeTable();
        table.setId(1);
        table.setSeats(2);
        Booking booking=new Booking();
        booking.setPartySize(4);
        when(cafeTableRepository.findById(1)).thenReturn(Optional.of(table));
        assertThrows(RuntimeException.class, ()->bookingService.createBooking(1, booking));
        verify(bookingRepository, never()).save(any());
    }
    @Test
    void createBooking_throws_whenTimeOverlaps(){
        CafeTable table=new CafeTable();
        table.setId(1);
        table.setSeats(4);
        Booking booking=new Booking();
        booking.setPartySize(2);
        booking.setBookingDate(LocalDate.of(2026, 11, 28));
        booking.setStartTime(LocalTime.of(18, 0));
        booking.setEndTime(LocalTime.of(20, 0));
        when(cafeTableRepository.findById(1)).thenReturn(Optional.of(table));
        when(bookingRepository.existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(1, booking.getBookingDate(), "CONFIRMED", booking.getEndTime(), booking.getStartTime())).thenReturn(true);
        assertThrows(RuntimeException.class, ()->bookingService.createBooking(1, booking));
        verify(bookingRepository, never()).save(any());
    }
    @Test
    void cancelBooking_setsCancelledStatus(){
        Booking booking=new Booking();
        booking.setId(2);
        booking.setStatus("CONFIRMED");
        when(bookingRepository.findById(2)).thenReturn(Optional.of(booking));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv->inv.getArgument(0));
        Booking result=bookingService.cancelBooking(2);
        assertEquals("CANCELLED", result.getStatus());
    }
    @Test
    void getAvailableTables_usesRepositoryFinders(){
        CafeTable t2=new CafeTable();
        t2.setId(2);
        t2.setSeats(4);
        CafeTable t3=new CafeTable();
        t3.setId(3);
        t3.setSeats(4);
        LocalDate date=LocalDate.of(2026, 11, 28);
        LocalTime start=LocalTime.of(19, 0);
        LocalTime end=LocalTime.of(21, 0);
        when(cafeTableRepository.findBySeatsGreaterThanEqual(3)).thenReturn(List.of(t2, t3));
        when(bookingRepository.existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(2, date, "CONFIRMED", end, start)).thenReturn(true);
        when(bookingRepository.existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(3, date, "CONFIRMED", end, start)).thenReturn(false);
        List<CafeTable> free=bookingService.getAvailableTables(date, start, end, 3);
        assertEquals(1, free.size());
        assertEquals(3, free.get(0).getId());
    }
}
