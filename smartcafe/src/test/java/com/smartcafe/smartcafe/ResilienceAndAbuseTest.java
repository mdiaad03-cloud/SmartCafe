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
    void tableCodes_adminSeesCode_publicNeverDoes_andGuestStartsSessionWithCode() throws Exception {
        TestCafe cafe = newCafe();
        TestCafe other = newCafe();
        Integer itemId = addItem(cafe, "Espresso", 40);

        String publicTables = ok(get("/api/tables").header("X-Cafe", cafe.slug()));
        assertFalse(publicTables.contains("accessCode"), publicTables);
        assertFalse(publicTables.contains("qrToken"), publicTables);

        String adminQrs = ok(as(cafe.token(), get("/api/tables/qr-codes")));
        Integer tableId = read(adminQrs, "$[0].id");
        String code = read(adminQrs, "$[0].accessCode");
        assertTrue(code.matches("\\d{4}"), "expected 4-digit code, got: " + code);

        // Wrong code refused
        String wrong = "0000".equals(code) ? "1111" : "0000";
        fails(403, "wrong table code",
            json(post("/api/session/start-by-code").header("X-Cafe", cafe.slug()),
                "{\"tableId\":" + tableId + ",\"code\":\"" + wrong + "\"}"));

        // Cross-tenant tableId refused
        fails(404, "Table not found",
            json(post("/api/session/start-by-code").header("X-Cafe", other.slug()),
                "{\"tableId\":" + tableId + ",\"code\":\"" + code + "\"}"));

        // Valid code in Arabic-Indic digits works and returns a usable sessionToken
        String arabicCode = toArabicDigits(code);
        String started = ok(json(post("/api/session/start-by-code").header("X-Cafe", cafe.slug()),
            "{\"tableId\":" + tableId + ",\"code\":\"" + arabicCode + "\"}"));
        String sessionToken = read(started, "$.sessionToken");
        assertNotNull(sessionToken);
        ok(json(post("/api/cart/items").header(SESSION, sessionToken), cartJson(itemId, 1, "Mona")));

        // Rotating QR invalidates old 4-digit code and accepts the new one
        String rotated = ok(as(cafe.token(), post("/api/tables/" + tableId + "/rotate-qr")));
        String newCode = read(rotated, "$.accessCode");
        if (!newCode.equals(code)) {
            fails(403, "wrong table code",
                json(post("/api/session/start-by-code").header("X-Cafe", cafe.slug()),
                    "{\"tableId\":" + tableId + ",\"code\":\"" + code + "\"}"));
        }
        ok(json(post("/api/session/start-by-code").header("X-Cafe", cafe.slug()),
            "{\"tableId\":" + tableId + ",\"code\":\"" + newCode + "\"}"));

        // Brute-force lockout: 5 wrong guesses -> 403, 6th -> 429
        rateLimits.setEnabled(true);
        rateLimiter.clear();
        String bad = "9999".equals(newCode) ? "8888" : "9999";
        for (int i = 0; i < 5; i++) {
            fails(403, "wrong table code",
                json(post("/api/session/start-by-code").header("X-Cafe", cafe.slug()),
                    "{\"tableId\":" + tableId + ",\"code\":\"" + bad + "\"}"));
        }
        fails(429, "too many requests",
            json(post("/api/session/start-by-code").header("X-Cafe", cafe.slug()),
                "{\"tableId\":" + tableId + ",\"code\":\"" + bad + "\"}"));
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
