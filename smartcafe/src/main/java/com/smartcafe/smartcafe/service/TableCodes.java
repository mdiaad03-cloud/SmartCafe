package com.smartcafe.smartcafe.service;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Locale;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// Derives a 4-digit table code from the session's access token and the business day, so it needs no schema change.
// It dies with the session, and changes at 05:00 Cairo time if the table stays open.
@Component
public class TableCodes {
    private final byte[] secret;
    private final CafeClock cafeClock;

    @Autowired
    public TableCodes(@Value("${app.jwt.secret:}") String secret, CafeClock cafeClock) {
        this.secret = secret.getBytes(StandardCharsets.UTF_8);
        this.cafeClock = cafeClock;
    }

    public String of(String sessionToken) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            byte[] digest = mac.doFinal(("session-code:" + sessionToken + ":" + cafeClock.businessDate()).getBytes(StandardCharsets.UTF_8));
            int value = ((digest[0] & 0x7F) << 24)
                | ((digest[1] & 0xFF) << 16)
                | ((digest[2] & 0xFF) << 8)
                | (digest[3] & 0xFF);
            return String.format(Locale.ROOT, "%04d", value % 10000);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Failed to compute table code", e);
        }
    }

    public String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        StringBuilder out = new StringBuilder(4);
        String trimmed = raw.strip();
        for (int i = 0; i < trimmed.length(); i++) {
            char ch = trimmed.charAt(i);
            if (ch >= '\u0660' && ch <= '\u0669') {
                out.append((char) ('0' + (ch - '\u0660')));
            } else if (ch >= '\u06F0' && ch <= '\u06F9') {
                out.append((char) ('0' + (ch - '\u06F0')));
            } else {
                out.append(ch);
            }
        }
        String normalized = out.toString();
        return normalized.matches("[0-9]{4}") ? normalized : null;
    }

    public boolean matches(String sessionToken, String raw) {
        String normalized = normalize(raw);
        if (normalized == null || sessionToken == null || sessionToken.isBlank()) {
            return false;
        }
        return MessageDigest.isEqual(
            of(sessionToken).getBytes(StandardCharsets.UTF_8),
            normalized.getBytes(StandardCharsets.UTF_8)
        );
    }
}
