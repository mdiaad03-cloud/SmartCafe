import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { createElement } from "react";
import { errorKey } from "../components/Dashboard/errors";
import { dictionaries, I18nProvider, useI18n } from "../i18n";

// Every error text the backend can answer with (contract and "Backend deviations").
const MESSAGES = [
  "note must be at most 200 characters",
  "name is required",
  "name must be at most 40 characters",
  "name must be at most 80 characters",
  "cafe name must be at most 80 characters",
  "quantity must be between 1 and 50",
  "cart is empty",
  "order is cancelled",
  "order already paid",
  "paid order can not be cancelled",
  "delivered order can not be cancelled",
  "category already exists",
  "category has items, move or delete them first",
  "price must be between 0 and 100000",
  "cost must be between 0 and 100000",
  "image must be at most 500 KB",
  "image must be JPEG, PNG or WebP",
  "category not found",
  "menu item not found",
  "invalid image",
  "session is not active",
  "session not found",
  "invalid option",
  "too many requests",
  "cafe is not accepting orders",
  "cafe not found",
  "booking is not available",
  "party size must be between 1 and 20",
  "Please select a table",
  "Invalid email or password",
  "email already used",
  "upgrade your plan",
  "table number already exists",
  "table limit reached for your plan",
  "table has an active session",
  "you can not change your own access",
  "user not found",
  "not allowed",
  "something went wrong",
  "not signed in",
  "not found",
  "Table not found",
  "Booking not found",
  "Not allowed to cancel this booking",
  "This table session is not yours",
  "cart item not found",
  "cart is full",
  "order not found",
  "service request not found",
  "image not found",
  "image storage is full",
  "invalid request",
  "please try again",
  "current password is wrong",
  "table has unpaid orders",
  "Table already booked for this time",
  "invalid phone number",
  "invalid email",
  "password must be 8 to 72 characters",
  "invalid date range",
  "date range must be at most 92 days",
  "booking date must be within the next 60 days",
  "Party size exceeds table seats",
  "Invalid booking time range",
  "Invalid booking status",
  "table number must be between 1 and 9999",
  "seats must be between 1 and 100",
  "service rate must be between 0 and 0.30",
  "invalid color",
  "invalid instapay handle",
  "an item can have at most 6 option groups",
  "an option group needs 1 to 12 choices",
  "option name is required",
  "option name must be at most 40 characters",
  "option price must be between 0 and 10000",
  "reason must be at most 200 characters",
  "cafe name is required",
  "amount must be between 0 and 1000000",
  "months must be between 1 and 12",
  "invalid plan",
  "invalid status",
  "invalid role",
  "invalid request type",
  "invalid payment method",
  "wrong table code",
  "table is not open",
  "platform cafe has no separate owner",
  "not available in support mode",
];

// Technical names stay Latin in Arabic too.
const latin = (text) => /[A-Za-z]/.test(text.replace(/JPG|PNG|WebP|Smart Cafe/g, ""));
const NONE = "no-translation";
const arabic = () => {
  localStorage.setItem("smartcafe_lang", "ar");
  return renderHook(() => useI18n(), { wrapper: ({ children }) => createElement(I18nProvider, null, children) }).result.current;
};

describe("server errors in Arabic", () => {
  it.each(MESSAGES)("%s", (message) => {
    const { errorText, t } = arabic();
    const shown = errorText(message, NONE);
    expect(shown).not.toBe(NONE);
    expect(latin(shown), shown).toBe(false);

    // The owner pages use a key instead of the text.
    const key = errorKey({ response: { status: 400, data: { error: message } } }, NONE);
    expect(dictionaries.ar[key], key).toBeTruthy();
    expect(latin(t(key)), t(key)).toBe(false);
    expect(dictionaries.en[key], key).toMatch(/^[A-Z]/);
  });

  it("translates the messages that name a menu item", () => {
    const { errorText } = arabic();
    const items = [{ name: "Latte", nameAr: "لاتيه" }];
    for (const message of [
      "Latte is sold out",
      "Latte is sold out, please remove it from the cart",
      "Latte has an invalid quantity, please remove it from the cart",
      "Latte changed, please add it again",
      "choose an option for Latte",
    ]) {
      const shown = errorText(message, NONE, items);
      expect(shown).toContain("لاتيه");
      expect(latin(shown), shown).toBe(false);
    }
  });
});
