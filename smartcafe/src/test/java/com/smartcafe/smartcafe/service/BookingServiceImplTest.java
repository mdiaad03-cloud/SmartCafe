package com.smartcafe.smartcafe.service;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import com.smartcafe.smartcafe.dto.TableView;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.Booking;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.repository.BookingRepository;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
@ExtendWith(MockitoExtension.class)
public class BookingServiceImplTest {
    private static final LocalDate DATE=LocalDate.of(2026, 11, 28);
    @Mock
    private BookingRepository bookingRepository;
    @Mock
    private CafeTableRepository cafeTableRepository;
    @Mock
    private CafeService cafeService;
    private BookingServiceImpl bookingService;
    private final Cafe cafe=new Cafe();
    @BeforeEach
    void setup(){
        CafeClock cafeClock=new CafeClock(Clock.fixed(Instant.parse("2026-11-20T12:00:00Z"), ZoneOffset.UTC));
        bookingService=new BookingServiceImpl(bookingRepository, cafeTableRepository, cafeService, cafeClock, "only-for-tests-jwt-secret-key-min-32-chars!");
        cafe.setBookingEnabled(true);
    }
    private CafeTable table(int id,int seats){
        CafeTable table=new CafeTable();
        table.setId(id);
        table.setNumber(id);
        table.setSeats(seats);
        return table;
    }
    private Booking booking(int partySize){
        Booking booking=new Booking();
        booking.setId(8);
        booking.setCustomerName("Mohamed");
        booking.setPhone("01000000000");
        booking.setPartySize(partySize);
        booking.setBookingDate(DATE);
        booking.setStartTime(LocalTime.of(18, 0));
        booking.setEndTime(LocalTime.of(20, 0));
        return booking;
    }
    @Test
    void createBooking_setsTableAndConfirmedStatus(){
        CafeTable table=table(1, 4);
        Booking booking=booking(2);
        when(cafeTableRepository.findLockedById(1)).thenReturn(Optional.of(table));
        when(cafeService.checkAcceptingOrders()).thenReturn(cafe);
        when(bookingRepository.existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(1, booking.getBookingDate(), "CONFIRMED", booking.getEndTime(), booking.getStartTime())).thenReturn(false);
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv->inv.getArgument(0));
        Booking result=bookingService.createBooking(1, booking);
        assertEquals("CONFIRMED", result.getStatus());
        assertEquals(table, result.getCafeTable());
        assertEquals(64, result.getCancelToken().length());
        verify(bookingRepository).save(booking);
    }
    @Test
    void createBooking_throws_whenPartySizeExceedsSeats(){
        when(cafeTableRepository.findLockedById(1)).thenReturn(Optional.of(table(1, 2)));
        when(cafeService.checkAcceptingOrders()).thenReturn(cafe);
        BusinessException ex=assertThrows(BusinessException.class, ()->bookingService.createBooking(1, booking(4)));
        assertEquals("Party size exceeds table seats", ex.getMessage());
        verify(bookingRepository, never()).save(any());
    }
    @Test
    void createBooking_throws_whenTimeOverlaps(){
        Booking booking=booking(2);
        when(cafeTableRepository.findLockedById(1)).thenReturn(Optional.of(table(1, 4)));
        when(cafeService.checkAcceptingOrders()).thenReturn(cafe);
        when(bookingRepository.existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(1, booking.getBookingDate(), "CONFIRMED", booking.getEndTime(), booking.getStartTime())).thenReturn(true);
        BusinessException ex=assertThrows(BusinessException.class, ()->bookingService.createBooking(1, booking));
        assertEquals("Table already booked for this time", ex.getMessage());
        verify(bookingRepository, never()).save(any());
    }
    @Test
    void cancelBooking_setsCancelledStatus_onlyWithItsToken(){
        Booking booking=booking(2);
        when(cafeTableRepository.findLockedById(1)).thenReturn(Optional.of(table(1, 4)));
        when(cafeService.checkAcceptingOrders()).thenReturn(cafe);
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv->inv.getArgument(0));
        when(bookingRepository.findById(8)).thenReturn(Optional.of(booking));
        String token=bookingService.createBooking(1, booking).getCancelToken();
        for(String wrong:new String[]{null, "", "x", token.toUpperCase()}){
            assertThrows(BusinessException.class, ()->bookingService.cancelBooking(8, wrong));
        }
        assertEquals("CONFIRMED", booking.getStatus());
        assertEquals("CANCELLED", bookingService.cancelBooking(8, token).getStatus());
    }
    @Test
    void getAvailableTables_usesRepositoryFinders(){
        LocalTime start=LocalTime.of(19, 0);
        LocalTime end=LocalTime.of(21, 0);
        when(cafeService.getCurrentCafe()).thenReturn(cafe);
        when(cafeTableRepository.findActiveWithSeats(3)).thenReturn(List.of(table(2, 4), table(3, 4)));
        when(bookingRepository.existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(2, DATE, "CONFIRMED", end, start)).thenReturn(true);
        when(bookingRepository.existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(3, DATE, "CONFIRMED", end, start)).thenReturn(false);
        List<TableView> free=bookingService.getAvailableTables(DATE, start, end, 3);
        assertEquals(1, free.size());
        assertEquals(3, free.get(0).id());
    }
}
