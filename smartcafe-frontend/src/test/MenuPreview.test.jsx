import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, test, vi } from "vitest";
import MenuPage from "../pages/MenuPage";
import { getCategories, getMenuItems } from "../services/menuService";

vi.mock("../services/menuService", () => ({
  getCategories: vi.fn(),
  getMenuItems: vi.fn(),
}));

function showMenu() {
  render(
    <MemoryRouter>
      <MenuPage activeCategory="All" searchQuery="" onSearchChange={() => {}} />
    </MemoryRouter>
  );
}

test("shows a read-only menu immediately and replaces it with live prices", async () => {
  let resolve;
  getCategories.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  getMenuItems.mockResolvedValueOnce([{ id: 1, name: "Latte", price: 99 }]);
  showMenu();
  expect(getMenuItems).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Add Latte" })).toBeDisabled();
  expect(screen.getByText("Iced Spanish Latte")).toBeVisible();
  resolve([]);
  expect(await screen.findByText("99")).toBeVisible();
  expect(screen.getByRole("button", { name: "Add Latte" })).toBeEnabled();
  expect(screen.queryByText("Iced Spanish Latte")).toBeNull();
});

test("keeps browsing available but prevents ordering when refresh fails", async () => {
  getCategories.mockResolvedValueOnce([]);
  getMenuItems.mockRejectedValueOnce(new Error("offline"));
  showMenu();
  expect(await screen.findByRole("button", { name: "Retry" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Add Latte" })).toBeDisabled();
});
