import { describe, it, expect, vi } from "vitest";
import { render, renderHook, screen, fireEvent, act } from "@testing-library/react";

import App from "../App";
import guestAr from "../i18n/ar";
import guestEn from "../i18n/en";
import ownerAr from "../i18n/owner.ar";
import ownerEn from "../i18n/owner.en";
import { dictionaries, I18nProvider, useI18n } from "../i18n";

vi.mock("../services/guestService", () => ({ getCafe: vi.fn().mockResolvedValue(null), getBill: vi.fn(), callTable: vi.fn() }));
vi.mock("../services/menuService", () => ({
  getCategories: vi.fn().mockResolvedValue([]),
  getMenuItems: vi.fn().mockResolvedValue([]),
}));

const placeholders = (text) => (text.match(/\{\w+\}/g) || []).sort();
const hook = (lang) => {
  localStorage.setItem("smartcafe_lang", lang);
  return renderHook(() => useI18n(), { wrapper: I18nProvider }).result;
};

describe("dictionaries", () => {
  it.each([
    ["guest", guestAr, guestEn],
    ["owner", ownerAr, ownerEn],
    ["merged", dictionaries.ar, dictionaries.en],
  ])("%s have identical keys and placeholders", (_, ar, en) => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en)) {
      expect(placeholders(ar[key]), key).toEqual(placeholders(en[key]));
    }
  });

  it("owner keys do not override guest keys with other text", () => {
    for (const key of Object.keys(ownerEn)) {
      if (key in guestEn) expect([ownerEn[key], ownerAr[key]], key).toEqual([guestEn[key], guestAr[key]]);
    }
  });
});

describe("useI18n", () => {
  it("is English without a provider", () => {
    const { result } = renderHook(() => useI18n());
    expect(result.current.lang).toBe("en");
    expect(result.current.dir).toBe("ltr");
    expect(result.current.t("nav.tableOrder", { n: 3 })).toBe("Table order • 3");
  });

  it("picks the Arabic name only in Arabic, with fallback", () => {
    const item = { name: "Latte", nameAr: "لاتيه" };
    const arabic = hook("ar").current;
    expect(arabic.itemName(item)).toBe("لاتيه");
    expect(arabic.itemName({ name: "Latte", nameAr: "" })).toBe("Latte");
    expect(arabic.itemName({ name: "Latte", nameAr: null })).toBe("Latte");
    expect(hook("en").current.itemName(item)).toBe("Latte");
  });

  it("translates exact and pattern backend errors and handles unknown ones", () => {
    const arabic = hook("ar").current;
    const items = [{ name: "Latte", nameAr: "لاتيه" }];
    expect(arabic.errorText("cart is empty", "error.sendOrder")).toBe("السلة فاضية.");
    expect(arabic.errorText("category already exists", "admin.saveError")).toBe("القسم ده موجود.");
    expect(arabic.errorText("Latte is sold out", "error.addItem", items)).toBe("لاتيه خلص.");
    expect(arabic.errorText("Latte is sold out, please remove it from the cart", "error.sendOrder", items)).toBe(
      "لاتيه خلص، شيله من السلة."
    );
    expect(arabic.errorText("Latte has an invalid quantity, please remove it from the cart", "error.sendOrder", items)).toBe(
      "لاتيه كميته مش صح، شيله من السلة."
    );
    expect(arabic.errorText("boom", "error.addItem")).toBe("مقدرناش نضيف الصنف.");
    expect(arabic.errorText(undefined, "error.addItem")).toBe("مقدرناش نضيف الصنف.");

    const english = hook("en").current;
    expect(english.errorText("boom", "error.addItem")).toBe("boom");
    expect(english.errorText("table is not open", "code.failed")).toBe("This table isn't open yet. Ask the cashier to open it and give you the code.");
    expect(english.errorText("Latte is sold out", "error.addItem", items)).toBe("Latte is sold out");
  });
});

describe("language switch", () => {
  it("starts in Arabic right-to-left, toggles and remembers the choice", async () => {
    localStorage.removeItem("smartcafe_lang");
    window.history.pushState({}, "", "/menu");
    const first = render(<App />);
    expect(document.documentElement).toHaveAttribute("lang", "ar");
    expect(document.documentElement).toHaveAttribute("dir", "rtl");
    expect(document.title).toBe("سمارت كافيه");

    const toEnglish = screen.getByRole("button", { name: "English" });
    expect(toEnglish).toHaveAttribute("lang", "en");
    await act(async () => fireEvent.click(toEnglish));

    expect(document.documentElement).toHaveAttribute("dir", "ltr");
    expect(document.title).toBe("Smart Cafe");
    expect(localStorage.getItem("smartcafe_lang")).toBe("en");
    expect(screen.getByRole("button", { name: "عربي" })).toHaveAttribute("lang", "ar");

    first.unmount();
    render(<App />);
    expect(document.documentElement).toHaveAttribute("lang", "en");
    expect(await screen.findByRole("button", { name: "Scan QR" })).toBeInTheDocument();
  });
});
