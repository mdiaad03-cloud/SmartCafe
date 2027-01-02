package com.smartcafe.smartcafe.service;
import static org.junit.jupiter.api.Assertions.*;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
public class TableCodesTest {
    private final TableCodes tableCodes=at(LocalDateTime.of(2027, 1, 10, 12, 0));
    private static TableCodes at(LocalDateTime cairo){
        Clock clock=Clock.fixed(cairo.atZone(CafeClock.ZONE).toInstant(), ZoneOffset.UTC);
        return new TableCodes("test-secret-012345678901234567890123", new CafeClock(clock));
    }
    @Test
    void of_isStableForOneToken_andNormallyDiffersBetweenTokens(){
        String code=tableCodes.of("session-a");
        assertTrue(code.matches("[0-9]{4}"), code);
        assertEquals(code, tableCodes.of("session-a"));
        assertTrue(tableCodes.matches("session-a", code));
        long different=IntStream.range(0, 20).mapToObj(i->tableCodes.of("session-"+i)).distinct().count();
        assertTrue(different>=18, "only "+different+" different codes");
    }
    @Test
    void code_changesAtFiveInTheMorning(){
        TableCodes before=at(LocalDateTime.of(2027, 1, 11, 4, 59));
        TableCodes after=at(LocalDateTime.of(2027, 1, 11, 5, 0));
        String oldCode=before.of("session-a");
        assertNotEquals(oldCode, after.of("session-a"));
        assertTrue(before.matches("session-a", oldCode));
        assertFalse(after.matches("session-a", oldCode));
        assertTrue(after.matches("session-a", after.of("session-a")));
    }
    @Test
    void code_staysTheSameAcrossMidnight(){
        String code=at(LocalDateTime.of(2027, 1, 10, 23, 59)).of("session-a");
        assertEquals(code, at(LocalDateTime.of(2027, 1, 11, 0, 1)).of("session-a"));
        assertTrue(at(LocalDateTime.of(2027, 1, 11, 4, 59)).matches("session-a", code));
    }
    @Test
    void matches_neverAcceptsAMissingToken(){
        for(String token:new String[]{null, "", "   "}){
            assertFalse(tableCodes.matches(token, "1234"));
            assertFalse(tableCodes.matches(token, tableCodes.of(token)));
        }
    }
}
