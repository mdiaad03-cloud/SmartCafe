package com.smartcafe.smartcafe.config;
// Things that are limited, with their key in app.rate-limit.limits.
public enum RateLimit {
    LOGIN,
    // Guesses for one email from one address, and the wider limit for one email from all addresses together.
    LOGIN_EMAIL,
    LOGIN_EMAIL_TOTAL,
    SIGNUP,
    SESSION,
    TABLE_CODE,
    TABLE_CODE_TOTAL,
    BOOKING,
    SERVICE_REQUEST,
    ORDER,
    UPLOAD
}
