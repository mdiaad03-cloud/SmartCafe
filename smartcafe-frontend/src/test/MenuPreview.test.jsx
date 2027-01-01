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

test("shows a skeleton, never another cafe's menu, until the live menu arrives", async () => {
  let resolve;
  getCategories.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
  getMenuItems.mockResolvedValueOnce([{ id: 1, name: "Latte", price: 99 }]);
  showMenu();
  expect(screen.getByRole("status")).toHaveTextContent("Loading the menu");
  expect(screen.queryByRole("button", { name: /^Add / })).toBeNull();
  resolve([]);
  expect(await screen.findByText("99")).toBeVisible();
  expect(screen.getByRole("button", { name: "Add Latte" })).toBeEnabled();
});

test("offers a retry when the menu can not be loaded", async () => {
  getCategories.mockResolvedValueOnce([]);
  getMenuItems.mockRejectedValueOnce(new Error("offline"));
  showMenu();
  expect(await screen.findByRole("button", { name: "Retry" })).toBeVisible();
  expect(screen.queryByRole("button", { name: /^Add / })).toBeNull();
});
