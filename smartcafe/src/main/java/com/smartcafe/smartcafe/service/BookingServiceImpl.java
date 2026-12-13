package com.smartcafe.smartcafe.service;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import com.smartcafe.smartcafe.model.Booking;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.repository.BookingRepository;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import lombok.AllArgsConstructor;
@Service
@AllArgsConstructor
public class BookingServiceImpl implements BookingService{
    private final BookingRepository bookingRepository;
    private final CafeTableRepository cafeTableRepository;
    @Override
    public Booking createBooking(Integer tableId, Booking booking){
        CafeTable cafeTable=cafeTableRepository.findById(tableId).orElseThrow(()->new RuntimeException("Table not found"));
        if(cafeTable.getSeats()<booking.getPartySize()){
            throw new RuntimeException("Party size exceeds table seats");
        }
        if(booking.getStartTime()!=null && booking.getEndTime()!=null && !booking.getStartTime().isBefore(booking.getEndTime())){
            throw new RuntimeException("Invalid booking time range");
        }
        boolean overlap=bookingRepository.existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(tableId, booking.getBookingDate(), "CONFIRMED", booking.getEndTime(), booking.getStartTime());
        if(overlap){
            throw new RuntimeException("Table already booked for this time");
        }
        booking.setCafeTable(cafeTable);
        booking.setStatus("CONFIRMED");
        return bookingRepository.save(booking);
    }
    @Override
    public List<Booking> getAllBookings(){
        return bookingRepository.findAll();
    }
    @Override
    public Booking cancelBooking(Integer id){
        Booking booking=bookingRepository.findById(id).orElseThrow(()->new RuntimeException("Booking not found"));
        booking.setStatus("CANCELLED");
        return bookingRepository.save(booking);
    }
    @Override
    public List<CafeTable> getAvailableTables(LocalDate date, LocalTime startTime, LocalTime endTime, int partySize){
        List<CafeTable> tables=cafeTableRepository.findBySeatsGreaterThanEqual(partySize);
        List<CafeTable> available=new ArrayList<>();
        for(CafeTable table:tables){
            boolean overlap=bookingRepository.existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(table.getId(), date, "CONFIRMED", endTime, startTime);
            if(!overlap){
                available.add(table);
            }
        }
        return available;
    }
}
