package com.smartcafe.smartcafe;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.Collections;
import java.util.HexFormat;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import com.smartcafe.smartcafe.config.ClientAddress;

public class ResilienceAndAbuseTest extends IntegrationTest {
    private static final byte[] MINIMAL_PNG = Base64.getDecoder().decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII="
    );

    @Test
    void login_rejectsOversizedPasswordAndHugeEmailWithout500() throws Exception {
        String p100 = "a".repeat(100);
        String p10k = "x".repeat(10_000);
        String pArabic = "\u0623".repeat(40); // 40 Arabic chars = 80 UTF-8 bytes
        String hugeEmail = "a".repeat(10_000) + "@evil.test";

        for (String password : new String[]{p100, p10k, pArabic}) {
            fails(401, "Invalid email or password",
                json(post("/api/auth/login"), "{\"email\":\"owner@cafe.test\",\"password\":\"" + password + "\"}"));
        }
        fails(401, "Invalid email or password",
            json(post("/api/auth/login"), "{\"email\":\"" + hugeEmail + "\",\"password\":\"secret123\"}"));
    }

    @Test
    void changePassword_rejectsOversizedCurrentPasswordWithout500() throws Exception {
        TestCafe cafe = newCafe();
        String p100 = "z".repeat(100);
        fails(400, "current password is wrong",
            as(cafe.token(), json(post("/api/auth/change-password"),
                "{\"currentPassword\":\"" + p100 + "\",\"newPassword\":\"new-safe-pass-1\"}")));
    }

    @Test
    void malformedPayloads_andExtremeNumbers_return400Never500() throws Exception {
        TestCafe cafe = newCafe();
        Integer categoryId = addCategory(cafe);

        mockMvc.perform(json(post("/api/auth/login"), "{broken")).andExpect(status().isBadRequest());
        mockMvc.perform(json(post("/api/auth/login"), "")).andExpect(status().isBadRequest());
        mockMvc.perform(json(post("/api/signup"), "")).andExpect(status().isBadRequest());
        mockMvc.perform(json(post("/api/bookings"), "")).andExpect(status().isBadRequest());
        mockMvc.perform(json(post("/api/bookings"), "{\"cafeTable\":{\"id\":1},\"partySize\":2147483647}")
            .header("X-Cafe", cafe.slug())).andExpect(status().is(org.hamcrest.Matchers.in(java.util.List.of(400, 404))));

        fails(400, "price must be between 0 and 100000",
            as(cafe.token(), json(post("/api/item/addnewItem"), itemJson("Neg", -5, categoryId, null))));
        mockMvc.perform(as(cafe.token(), json(post("/api/item/addnewItem"),
            "{\"name\":\"NaNItem\",\"price\":\"NaN\",\"available\":true,\"category\":{\"id\":" + categoryId + "}}")))
            .andExpect(status().isBadRequest());
        fails(400, "service rate must be between 0 and 0.30",
            as(cafe.token(), json(put("/api/cafe/settings"), "{\"name\":\"Cafe\",\"serviceRate\":99}")));
    }

    @Test
    void cartOptions_rejectsMassiveOrNullChoiceIds() throws Exception {
        TestCafe cafe = newCafe();
        Integer itemId = addItem(cafe, "Latte", 50);
        Guest guest = sitAt(cafe, 1);

        String manyChoices = String.join(",", Collections.nCopies(200, "\"fake\""));
        fails(400, "invalid option",
            as(guest, json(post("/api/cart/items"),
                "{\"menuItemId\":" + itemId + ",\"quantity\":1,\"addedBy\":\"Ali\",\"choiceIds\":[" + manyChoices + "]}")));
        fails(400, "invalid option",
            as(guest, json(post("/api/cart/items"),
                "{\"menuItemId\":" + itemId + ",\"quantity\":1,\"addedBy\":\"Ali\",\"choiceIds\":[null]}")));
    }

    @Test
    void imageUpload_rejectsFakePolyglot_andServesCspSandboxHeader() throws Exception {
        TestCafe cafe = newCafe();
        MockMultipartFile empty = new MockMultipartFile("file", "empty.png", "image/png", new byte[0]);
        MockMultipartFile svg = new MockMultipartFile("file", "xss.svg", "image/svg+xml",
            "<svg><script>alert(1)</script></svg>".getBytes(StandardCharsets.UTF_8));
        fails(400, "image must be JPEG, PNG or WebP", as(cafe.token(), multipart("/api/item/uploadImage").file(empty)));
        fails(400, "image must be JPEG, PNG or WebP", as(cafe.token(), multipart("/api/item/uploadImage").file(svg)));

        MockMultipartFile png = new MockMultipartFile("file", "ok.png", "image/png", MINIMAL_PNG);
        String url = read(ok(as(cafe.token(), multipart("/api/item/uploadImage").file(png))), "$.url");
        mockMvc.perform(get(url))
            .andExpect(status().isOk())
            .andExpect(header().string("X-Content-Type-Options", "nosniff"))
            .andExpect(header().string("Content-Security-Policy", "default-src 'none'; sandbox"));
    }

    @Test
    void platform_refusesSuspendingCafeOne() throws Exception {
        fails(400, "platform cafe can not be suspended",
            as(superAdmin(), json(put("/api/admin/cafes/1"), "{\"status\":\"SUSPENDED\"}")));
    }

    @Test
    void injectionStrings_inQrSlugSearchAndNotes_neverCrashOrLeak() throws Exception {
        String[] payloads = {"' OR 1=1 --", "../../etc/passwd", "; DROP TABLE orders; --"};
        for (String p : payloads) {
            mockMvc.perform(get("/api/cafe").header("X-Cafe", p))
                .andExpect(status().isNotFound());
            mockMvc.perform(get("/api/tables/{token}", p))
                .andExpect(status().is(org.hamcrest.Matchers.in(java.util.List.of(400, 404))));
            mockMvc.perform(as(superAdmin(), get("/api/admin/cafes").param("query", p)))
                .andExpect(status().isOk())
                .andExpect(content().string("[]"));
        }
    }

    @Test
    void clientAddress_edgeSecretGuardsRealClientIp() throws Exception {
        String hash = HexFormat.of().formatHex(
            MessageDigest.getInstance("SHA-256").digest("edge-secret-123".getBytes(StandardCharsets.UTF_8)));
        ClientAddress ca = new ClientAddress(true, hash);

        MockHttpServletRequest valid = new MockHttpServletRequest();
        valid.setRemoteAddr("10.0.0.1");
        valid.addHeader("CF-Connecting-IP", "172.64.0.1");
        valid.addHeader("X-Edge-Secret", "edge-secret-123");
        valid.addHeader("X-Real-Client-IP", "197.42.10.20");
        assertEquals("197.42.10.20", ca.of(valid));

        MockHttpServletRequest validV6 = new MockHttpServletRequest();
        validV6.setRemoteAddr("10.0.0.1");
        validV6.addHeader("X-Edge-Secret", "edge-secret-123");
        validV6.addHeader("X-Real-Client-IP", "2001:db8:abcd:0012::1");
        assertEquals("20010db8abcd0012", ca.of(validV6));

        MockHttpServletRequest wrongSecret = new MockHttpServletRequest();
        wrongSecret.setRemoteAddr("10.0.0.1");
        wrongSecret.addHeader("CF-Connecting-IP", "172.64.0.1");
        wrongSecret.addHeader("X-Edge-Secret", "wrong");
        wrongSecret.addHeader("X-Real-Client-IP", "197.42.10.20");
        assertEquals("172.64.0.1", ca.of(wrongSecret));

        MockHttpServletRequest missingSecret = new MockHttpServletRequest();
        missingSecret.setRemoteAddr("10.0.0.1");
        missingSecret.addHeader("CF-Connecting-IP", "172.64.0.1");
        missingSecret.addHeader("X-Real-Client-IP", "197.42.10.20");
        assertEquals("172.64.0.1", ca.of(missingSecret));

        MockHttpServletRequest hostname = new MockHttpServletRequest();
        hostname.setRemoteAddr("10.0.0.1");
        hostname.addHeader("CF-Connecting-IP", "172.64.0.1");
        hostname.addHeader("X-Edge-Secret", "edge-secret-123");
        hostname.addHeader("X-Real-Client-IP", "evil.example");
        assertEquals("172.64.0.1", ca.of(hostname));

        MockHttpServletRequest hashAsSecret = new MockHttpServletRequest();
        hashAsSecret.setRemoteAddr("10.0.0.1");
        hashAsSecret.addHeader("CF-Connecting-IP", "172.64.0.1");
        hashAsSecret.addHeader("X-Edge-Secret", hash);
        hashAsSecret.addHeader("X-Real-Client-IP", "197.42.10.20");
        assertEquals("172.64.0.1", ca.of(hashAsSecret));

        assertEquals("172.64.0.1", new ClientAddress(true, "").of(valid));
        assertThrows(IllegalArgumentException.class, () -> new ClientAddress(true, "abcd"));
    }

    @Test
    void tableCodes_belongToTheOpenSession_andOnlyStaffSeeThem() throws Exception {
        TestCafe cafe = newCafe();
        TestCafe other = newCafe();
        Integer itemId = addItem(cafe, "Espresso", 40);

        String publicTables = ok(get("/api/tables").header("X-Cafe", cafe.slug()));
        assertFalse(publicTables.contains("\"code\""), publicTables);
        assertFalse(publicTables.contains("accessCode"), publicTables);
        assertFalse(publicTables.contains("qrToken"), publicTables);

        String adminQrs = ok(as(cafe.token(), get("/api/tables/qr-codes")));
        assertFalse(adminQrs.contains("accessCode"), adminQrs);
        Integer tableId = read(adminQrs, "$[0].id");
        String qr = read(adminQrs, "$[0].qrToken");

        // No open session: no code to see or to use
        assertEquals("[]", ok(as(cafe.token(), get("/api/session/codes"))));
        fails(400, "table is not open", startByCode(cafe, tableId, "1234"));

        String opened = ok(as(cafe.token(), post("/api/session/open/" + tableId)));
        assertEquals(2, (int) read(opened, "$.length()"), opened);
        assertEquals(tableId, read(opened, "$.tableId"));
        assertFalse(opened.contains("sessionToken"), opened);
        String code = read(opened, "$.code");
        assertTrue(code.matches("\\d{4}"), "expected 4-digit code, got: " + code);
        assertEquals(code, read(ok(as(cafe.token(), post("/api/session/open/" + tableId))), "$.code"));

        String codes = ok(as(cafe.token(), get("/api/session/codes")));
        assertEquals(1, (int) read(codes, "$.length()"), codes);
        assertEquals(tableId, read(codes, "$[0].tableId"));
        assertEquals(code, read(codes, "$[0].code"));

        // Wrong code refused
        fails(403, "wrong table code", startByCode(cafe, tableId, "0000".equals(code) ? "1111" : "0000"));

        // Another cafe reaches nothing
        fails(404, "Table not found", startByCode(other, tableId, code));
        assertEquals("[]", ok(as(other.token(), get("/api/session/codes"))));
        fails(404, "Table not found", as(other.token(), post("/api/session/open/" + tableId)));

        // The right code in Arabic-Indic digits joins and returns a usable sessionToken
        String started = ok(startByCode(cafe, tableId, toArabicDigits(code)));
        Integer sessionId = read(started, "$.id");
        String sessionToken = read(started, "$.sessionToken");
        ok(json(post("/api/cart/items").header(SESSION, sessionToken), cartJson(itemId, 1, "Mona")));

        // The printed QR joins the same session, and rotating it leaves the code working
        assertEquals(sessionId, read(ok(post("/api/session/start/" + qr)), "$.id"));
        ok(as(cafe.token(), post("/api/tables/" + tableId + "/rotate-qr")));
        assertEquals(sessionId, read(ok(startByCode(cafe, tableId, code)), "$.id"));

        // The code dies with the session
        ok(as(cafe.token(), put("/api/session/end/" + tableId)));
        fails(400, "table is not open", startByCode(cafe, tableId, code));
        String newCode = openWithOtherCode(cafe, tableId, code);
        fails(403, "wrong table code", startByCode(cafe, tableId, code));

        // Brute-force lockout: 5 wrong guesses -> 403, 6th -> 429
        rateLimits.setEnabled(true);
        rateLimiter.clear();
        String bad = "9999".equals(newCode) ? "8888" : "9999";
        for (int i = 0; i < 5; i++) {
            fails(403, "wrong table code", startByCode(cafe, tableId, bad));
        }
        fails(429, "too many requests", startByCode(cafe, tableId, bad));

        // The limits are per session, so the next one works at once
        ok(as(cafe.token(), put("/api/session/end/" + tableId)));
        String nextCode = read(ok(as(cafe.token(), post("/api/session/open/" + tableId))), "$.code");
        ok(startByCode(cafe, tableId, nextCode));
    }

    private MockHttpServletRequestBuilder startByCode(TestCafe cafe, Integer tableId, String code) {
        return json(post("/api/session/start-by-code").header("X-Cafe", cafe.slug()),
            "{\"tableId\":" + tableId + ",\"code\":\"" + code + "\"}");
    }

    // Two sessions can get the same code by chance, so open again until the code differs.
    private String openWithOtherCode(TestCafe cafe, Integer tableId, String oldCode) throws Exception {
        for (int i = 0; i < 20; i++) {
            String code = read(ok(as(cafe.token(), post("/api/session/open/" + tableId))), "$.code");
            if (!code.equals(oldCode)) {
                return code;
            }
            ok(as(cafe.token(), put("/api/session/end/" + tableId)));
        }
        return fail("every new session got the code " + oldCode);
    }

    private static String toArabicDigits(String digits) {
        StringBuilder sb = new StringBuilder();
        for (char c : digits.toCharArray()) {
            sb.append((char) ('\u0660' + (c - '0')));
        }
        return sb.toString();
    }

    @Test
    void demoSession_worksOnlyForDemoCafe_neverForOtherCafes() throws Exception {
        TestCafe other = newCafe();
        fails(404, "cafe not found", post("/api/session/demo").header("X-Cafe", other.slug()));
        fails(404, "cafe not found", post("/api/session/demo"));

        // Ensure cafe 1 (demo) has at least one active table in the test DB.
        String existingTables = ok(get("/api/tables").header("X-Cafe", "demo"));
        if ("[]".equals(existingTables.trim())) {
            ok(as(superAdmin(), json(post("/api/tables/addTable"), "{\"number\":1,\"seats\":4}")));
        }

        mockMvc.perform(post("/api/session/demo").header("X-Cafe", "demo"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.sessionToken").isNotEmpty())
            .andExpect(jsonPath("$.cafe.slug").value("demo"));
    }
}
