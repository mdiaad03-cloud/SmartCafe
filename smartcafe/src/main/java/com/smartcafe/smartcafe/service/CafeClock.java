package com.smartcafe.smartcafe.service;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.springframework.stereotype.Component;
import lombok.AllArgsConstructor;
// Times are stored in UTC. Days are Cairo days, and a business day runs from 05:00 to 05:00.
@Component
@AllArgsConstructor
public class CafeClock {
    public static final ZoneId ZONE=ZoneId.of("Africa/Cairo");
    private static final int DAY_STARTS_AT=5;
    private final Clock clock;
    public LocalDateTime nowUtc(){
        return LocalDateTime.ofInstant(clock.instant(), ZoneOffset.UTC);
    }
    public LocalDateTime nowLocal(){
        return toLocal(nowUtc());
    }
    public LocalDate today(){
        return nowLocal().toLocalDate();
    }
    public LocalDate businessDate(){
        return businessDate(nowUtc());
    }
    public static LocalDate businessDate(LocalDateTime utc){
        return toLocal(utc).minusHours(DAY_STARTS_AT).toLocalDate();
    }
    public static LocalDateTime toLocal(LocalDateTime utc){
        return utc.atZone(ZoneOffset.UTC).withZoneSameInstant(ZONE).toLocalDateTime();
    }
    public static LocalDateTime toUtc(LocalDateTime local){
        return local.atZone(ZONE).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
    }
}
