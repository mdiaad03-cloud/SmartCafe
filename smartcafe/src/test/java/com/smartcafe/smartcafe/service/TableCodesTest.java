package com.smartcafe.smartcafe.service;
import static org.junit.jupiter.api.Assertions.*;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
public class TableCodesTest {
    private final TableCodes tableCodes=new TableCodes("test-secret-012345678901234567890123");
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
    void matches_neverAcceptsAMissingToken(){
        for(String token:new String[]{null, "", "   "}){
            assertFalse(tableCodes.matches(token, "1234"));
            assertFalse(tableCodes.matches(token, tableCodes.of(token)));
        }
    }
}
