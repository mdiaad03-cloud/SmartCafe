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

// Derives a deterministic 4-digit access code per table QR token with zero schema migrations.
@Component
public class TableCodes {
    private final byte[] secret;

    @Autowired
    public TableCodes(@Value("${app.jwt.secret:}") String secret) {
        String key = (secret != null && !secret.isBlank()) ? secret : "dev-table-code-secret";
        this.secret = key.getBytes(StandardCharsets.UTF_8);
    }

    public String of(String qrToken) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            byte[] digest = mac.doFinal(("table-code:" + qrToken).getBytes(StandardCharsets.UTF_8));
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

    public boolean matches(String qrToken, String raw) {
        String normalized = normalize(raw);
        if (normalized == null || qrToken == null || qrToken.isBlank()) {
            return false;
        }
        return MessageDigest.isEqual(
            of(qrToken).getBytes(StandardCharsets.UTF_8),
            normalized.getBytes(StandardCharsets.UTF_8)
        );
    }
}
