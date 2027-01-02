import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import Navbar from "../components/Navbar/Navbar";
import BookingForm from "../components/BookingForm/BookingForm";
import MenuSection from "../components/MenuSection/MenuSection";
import NamePopup from "../components/NamePopup/NamePopup";
import NameFields from "../components/MenuAdmin/NameFields";
import ProductCard from "../components/ProductCard/ProductCard";
import MenuAdminPage from "../pages/MenuAdminPage";
import { I18nProvider } from "../i18n";
import { CafeContext } from "../context/cafe";
import { demoCafe } from "./cafeMock";

vi.mock("../services/menuService", () => ({
  getCategories: vi.fn().mockResolvedValue([]),
  getMenuItems: vi.fn().mockResolvedValue([]),
}));

const showNavbar = (props, lang = "en") => {
  localStorage.setItem("smartcafe_lang", lang);
  return render(
    <I18nProvider>
      <MemoryRouter>
        <CafeContext.Provider value={{ cafe: demoCafe, missing: false, closed: false }}>
          <Navbar {...props} />
        </CafeContext.Provider>
      </MemoryRouter>
    </I18nProvider>
  );
};

// jsdom has no layout, so these check which parts are shown below the md breakpoint.
describe("navbar on a phone", () => {
  it("shows the cafe's name, hidden on a phone but kept on the link", () => {
    showNavbar({});
    const link = screen.getByRole("link", { name: "Demo Beans" });
    expect(link.querySelector("span.hidden")).toHaveTextContent("Demo Beans");
    expect(link).toHaveAttribute("href", "/menu");
    expect(screen.getAllByRole("link", { name: /Book/ })[0]).toHaveAttribute("href", "/c/demo/booking");
  });

  it.each([
    ["en", "عربي", "ع"],
    ["ar", "English", "EN"],
  ])("shows a short language label in %s", (lang, full, short) => {
    showNavbar({}, lang);
    const button = screen.getByRole("button", { name: full });
    expect(button).toHaveClass("min-h-[44px]", "min-w-[44px]");
    expect(screen.getByText(short)).toHaveClass("md:hidden");
    expect(screen.getByText(full)).toHaveClass("hidden", "md:inline");
  });

  it("hides the table pill without a table", () => {
    showNavbar({ tableNumber: null });
    expect(screen.getByText("No table").parentElement).toHaveClass("hidden", "md:inline-flex");
  });

  it.each([
    ["en", "Table 4", "• Live"],
    ["ar", "ترابيزة 4", "• متصل"],
  ])("shows only the table number in %s", (lang, table, live) => {
    showNavbar({ tableNumber: 4 }, lang);
    expect(screen.getByText(table).parentElement).not.toHaveClass("hidden");
    expect(screen.getByText(live)).toHaveClass("hidden", "md:inline");
  });

  it("shows the cart count and keeps the full text for screen readers", () => {
    showNavbar({ cartCount: 3 });
    expect(screen.getByText("3")).toHaveClass("md:hidden");
    expect(screen.getByText("Table order • 3")).toHaveClass("sr-only", "md:not-sr-only");
  });
});

describe("input direction", () => {
  const followsTextOnceTyped = (input) => {
    expect(input).not.toHaveAttribute("dir");
    fireEvent.change(input, { target: { value: "abc" } });
    expect(input).toHaveAttribute("dir", "auto");
    fireEvent.change(input, { target: { value: "" } });
    expect(input).not.toHaveAttribute("dir");
  };

  it("booking name", () => {
    render(<BookingForm onSubmit={() => {}} />);
    followsTextOnceTyped(screen.getByLabelText("Your name"));
  });

  it("name popup", () => {
    render(<NamePopup isOpen onSave={() => {}} onClose={() => {}} />);
    followsTextOnceTyped(screen.getByPlaceholderText("e.g. Mohamed"));
  });

  it("note", () => {
    render(<ProductCard item={{ id: 1, name: "Latte", price: 1 }} onAddToCart={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    followsTextOnceTyped(screen.getByLabelText("Note for Latte"));
  });

  it("menu search", () => {
    function Search() {
      const [query, setQuery] = useState("");
      return (
        <MenuSection categories={[]} menuItems={[]} activeCategory="All" searchQuery={query} onSearchChange={setQuery} />
      );
    }
    render(<Search />);
    followsTextOnceTyped(screen.getByLabelText("Search menu"));
  });

  it("admin search", () => {
    render(
      <MemoryRouter>
        <MenuAdminPage />
      </MemoryRouter>
    );
    followsTextOnceTyped(screen.getByLabelText("Search items"));
  });

  it("dialog names", () => {
    function Names() {
      const [names, setNames] = useState({ nameAr: "", nameEn: "" });
      return <NameFields names={names} onChange={setNames} />;
    }
    render(<Names />);
    followsTextOnceTyped(screen.getByLabelText("Arabic name"));
    followsTextOnceTyped(screen.getByLabelText("English name (optional)"));
  });
});
