package com.smartcafe.smartcafe.service;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.dto.TableView;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.Booking;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.repository.BookingRepository;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
@Service
public class BookingServiceImpl implements BookingService{
    private static final int MAX_PARTY=20;
    private static final int MAX_DAYS_AHEAD=60;
    private final BookingRepository bookingRepository;
    private final CafeTableRepository cafeTableRepository;
    private final CafeService cafeService;
    private final CafeClock cafeClock;
    private final String secret;
    public BookingServiceImpl(BookingRepository bookingRepository,CafeTableRepository cafeTableRepository,CafeService cafeService,CafeClock cafeClock,@Value("${app.jwt.secret:}") String secret){
        this.bookingRepository=bookingRepository;
        this.cafeTableRepository=cafeTableRepository;
        this.cafeService=cafeService;
        this.cafeClock=cafeClock;
        this.secret=secret;
    }
    @Override
    @Transactional
    public Booking createBooking(Integer tableId, Booking booking){
        // The table row lock keeps two requests from booking the same time.
        CafeTable cafeTable=cafeTableRepository.findLockedById(tableId).orElseThrow(()->BusinessException.notFound("Table not found"));
        checkBookingEnabled(cafeService.checkAcceptingOrders());
        booking.setCustomerName(Texts.required(booking.getCustomerName(), 80, "name"));
        booking.setPhone(Texts.phone(booking.getPhone()));
        checkTime(booking.getBookingDate(), booking.getStartTime(), booking.getEndTime());
        checkPartySize(booking.getPartySize());
        if(cafeTable.getSeats()<booking.getPartySize()){
            throw new BusinessException("Party size exceeds table seats");
        }
        if(isTaken(tableId, booking.getBookingDate(), booking.getStartTime(), booking.getEndTime())){
            throw BusinessException.conflict("Table already booked for this time");
        }
        booking.setCafeTable(cafeTable);
        booking.setStatus("CONFIRMED");
        Booking saved=bookingRepository.save(booking);
        saved.setCancelToken(computeCancelToken(saved));
        return saved;
    }
    @Override
    @Transactional(readOnly=true)
    public List<Booking> getAllBookings(){
        return bookingRepository.findAllWithTable();
    }
    @Override
    @Transactional
    public Booking cancelBooking(Integer id, String cancelToken){
        Booking booking=bookingRepository.findById(id).orElseThrow(()->BusinessException.notFound("Booking not found"));
        if(!CurrentStaff.isAdminOrCashier()){
            if(!isCancelToken(booking, cancelToken)){
                throw BusinessException.forbidden("Not allowed to cancel this booking");
            }
            cafeService.checkAcceptingOrders();
        }
        booking.setStatus("CANCELLED");
        return bookingRepository.save(booking);
    }
    @Override
    @Transactional(readOnly=true)
    public List<TableView> getAvailableTables(LocalDate date, LocalTime startTime, LocalTime endTime, int partySize){
        checkBookingEnabled(cafeService.getCurrentCafe());
        checkTime(date, startTime, endTime);
        checkPartySize(partySize);
        List<TableView> available=new ArrayList<>();
        for(CafeTable table:cafeTableRepository.findActiveWithSeats(partySize)){
            if(!isTaken(table.getId(), date, startTime, endTime)){
                available.add(new TableView(table.getId(), table.getNumber(), table.getSeats(), table.getStatus()));
            }
        }
        return available;
    }
    private boolean isTaken(Integer tableId,LocalDate date,LocalTime startTime,LocalTime endTime){
        return bookingRepository.existsByCafeTableIdAndBookingDateAndStatusAndStartTimeLessThanAndEndTimeGreaterThan(tableId, date, "CONFIRMED", endTime, startTime);
    }
    private void checkBookingEnabled(Cafe cafe){
        if(!cafe.isBookingEnabled()){
            throw new BusinessException("booking is not available");
        }
    }
    private void checkTime(LocalDate date,LocalTime startTime,LocalTime endTime){
        if(date==null||startTime==null||endTime==null||!startTime.isBefore(endTime)){
            throw new BusinessException("Invalid booking time range");
        }
        LocalDate today=cafeClock.today();
        if(date.isBefore(today)||date.isAfter(today.plusDays(MAX_DAYS_AHEAD))){
            throw new BusinessException("booking date must be within the next "+MAX_DAYS_AHEAD+" days");
        }
        if(date.equals(today)&&endTime.isBefore(cafeClock.nowLocal().toLocalTime())){
            throw new BusinessException("Invalid booking time range");
        }
    }
    private void checkPartySize(int partySize){
        if(partySize<1||partySize>MAX_PARTY){
            throw new BusinessException("party size must be between 1 and "+MAX_PARTY);
        }
    }
    private boolean isCancelToken(Booking booking,String cancelToken){
        return cancelToken!=null&&!cancelToken.isBlank()&&MessageDigest.isEqual(computeCancelToken(booking).getBytes(StandardCharsets.UTF_8), cancelToken.getBytes(StandardCharsets.UTF_8));
    }
    private String computeCancelToken(Booking b){
        try{
            Mac mac=Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String payload="booking-cancel:"+b.getId()+":"+(b.getPhone()!=null?b.getPhone():"");
            return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        }catch(GeneralSecurityException e){
            throw new IllegalStateException("Failed to compute cancel token", e);
        }
    }
}
