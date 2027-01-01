import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import MenuAdminPage from "../pages/MenuAdminPage";
import { I18nProvider } from "../i18n";
import { latinText } from "./latin";
import * as menu from "../services/menuService";
import { preparePhoto } from "../utils/image";

vi.mock("../services/menuService", () => ({
  getCategories: vi.fn(),
  getMenuItems: vi.fn(),
  addCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  addItem: vi.fn(),
  updateItem: vi.fn(),
  updateAvailability: vi.fn(),
  deleteItem: vi.fn(),
  uploadImage: vi.fn(),
}));
vi.mock("../utils/image", () => ({ preparePhoto: vi.fn() }));

const drinks = { id: 1, name: "Drinks", nameAr: "مشروبات" };
const bakery = { id: 2, name: "Bakery", nameAr: "" };
const latte = { id: 10, name: "Latte", nameAr: "لاتيه", price: 45.5, available: true, image: "", category: drinks };
const httpError = (error) => Object.assign(new Error("400"), { response: { status: 400, data: { error } } });

const show = async () => {
  render(
    <MemoryRouter>
      <MenuAdminPage />
    </MemoryRouter>
  );
  await screen.findAllByRole("region");
};
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const pickPhoto = async () => {
  fireEvent.change(screen.getByLabelText("Photo"), { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });
  await screen.findByRole("button", { name: "Remove" });
};
const fillNewItem = () => {
  click("Add item");
  type("Arabic name", "  قهوة  ");
  type("Price (EGP)", "٤٥٫٥");
  type("Category", "1");
};

beforeEach(() => {
  vi.resetAllMocks();
  menu.getCategories.mockResolvedValue([drinks, bakery]);
  menu.getMenuItems.mockResolvedValue([latte]);
  preparePhoto.mockResolvedValue(new Blob(["x"], { type: "image/webp" }));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("list", () => {
  it("groups items by category, keeps empty ones and searches both names", async () => {
    await show();
    const [first, second] = screen.getAllByRole("region");
    expect(within(first).getByText("Latte")).toBeInTheDocument();
    expect(within(first).getByText("لاتيه")).toBeInTheDocument();
    expect(within(first).getByText("1 items")).toBeInTheDocument();
    expect(within(second).getByText("No items yet")).toBeInTheDocument();

    type("Search items", "لاتيه");
    expect(screen.getAllByRole("region")).toHaveLength(1);
    type("Search items", "zzz");
    expect(screen.getByText("No items match your search.")).toBeInTheDocument();
  });

  it("shows a load error with a retry", async () => {
    menu.getMenuItems.mockRejectedValueOnce(new Error("offline"));
    render(
      <MemoryRouter>
        <MenuAdminPage />
      </MemoryRouter>
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the menu.");
    click("Retry");
    expect(await screen.findByText("Latte")).toBeInTheDocument();
  });
});

describe("item dialog", () => {
  it("creates an item with only an Arabic name and Arabic-digit price", async () => {
    await show();
    fillNewItem();
    click("Save");

    expect(await screen.findByText("Saved")).toHaveAttribute("role", "status");
    expect(menu.addItem).toHaveBeenCalledWith({
      name: "قهوة",
      nameAr: "قهوة",
      price: 45.5,
      image: "",
      available: true,
      category: { id: 1 },
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(menu.getMenuItems).toHaveBeenCalledTimes(2);
  });

  it("edits an item and leaves a copied English name empty", async () => {
    menu.getMenuItems.mockResolvedValue([{ ...latte, name: "لاتيه" }]);
    await show();
    click("Edit لاتيه");
    expect(screen.getByLabelText("English name (optional)")).toHaveValue("");
    expect(screen.getByLabelText("Price (EGP)")).toHaveValue("45.5");
    type("English name (optional)", "Latte");
    fireEvent.click(screen.getByRole("checkbox", { name: "Available" }));
    click("Save");

    await waitFor(() =>
      expect(menu.updateItem).toHaveBeenCalledWith(10, {
        name: "Latte",
        nameAr: "لاتيه",
        price: 45.5,
        image: "",
        available: false,
        category: { id: 1 },
      })
    );
  });

  it("validates name, price and category", async () => {
    await show();
    click("Add item");
    click("Save");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a name in Arabic or English.");
    type("English name (optional)", "Tea");
    for (const [price, message] of [
      ["abc", "up to 2 decimals"],
      ["1.234", "up to 2 decimals"],
      ["0", "greater than zero"],
      ["100001", "more than 100000"],
    ]) {
      type("Price (EGP)", price);
      click("Save");
      expect(screen.getByRole("alert")).toHaveTextContent(message);
    }
    type("Price (EGP)", "20");
    click("Save");
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a category.");
    expect(menu.addItem).not.toHaveBeenCalled();
  });

  it("moves focus in, closes on Escape and gives focus back", async () => {
    await show();
    const opener = screen.getByRole("button", { name: "Add item" });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog", { name: "New item" })).toHaveAttribute("aria-modal", "true");
    expect(screen.getByLabelText("Arabic name")).toHaveFocus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("uploads the photo on save, once, and disables save meanwhile", async () => {
    let finish;
    menu.uploadImage.mockResolvedValue({ url: "/api/item/image/abc" });
    menu.addItem.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await show();
    fillNewItem();
    await pickPhoto();
    expect(menu.uploadImage).not.toHaveBeenCalled();

    click("Save");
    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    fireEvent.submit(screen.getByRole("dialog").querySelector("form"));
    await waitFor(() => expect(menu.addItem).toHaveBeenCalledTimes(1));
    expect(menu.addItem.mock.calls[0][0].image).toBe("/api/item/image/abc");
    expect(menu.uploadImage).toHaveBeenCalledTimes(1);
    finish({});
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps the values after a failed save and does not upload again", async () => {
    menu.uploadImage.mockResolvedValue({ url: "/api/item/image/abc" });
    menu.addItem.mockRejectedValueOnce(httpError("category not found")).mockResolvedValue({});
    await show();
    fillNewItem();
    await pickPhoto();
    click("Save");

    expect(await screen.findByRole("alert")).toHaveTextContent("category not found");
    expect(screen.getByLabelText("Arabic name")).toHaveValue("  قهوة  ");
    expect(screen.getByLabelText("Price (EGP)")).toHaveValue("٤٥٫٥");

    click("Save");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(menu.uploadImage).toHaveBeenCalledTimes(1);
    expect(menu.addItem).toHaveBeenCalledTimes(2);
  });

  it("removes a saved photo and reports an unreadable one", async () => {
    menu.getMenuItems.mockResolvedValue([{ ...latte, image: "/api/item/image/old" }]);
    vi.stubEnv("VITE_API_BASE_URL", "");
    preparePhoto.mockRejectedValue(new Error("not an image"));
    await show();
    click("Edit Latte");
    expect(screen.getByAltText("Photo preview")).toHaveAttribute("src", "/api/item/image/old");
    fireEvent.change(screen.getByLabelText("Photo"), { target: { files: [new File(["x"], "a.txt")] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't read that photo.");
    click("Remove");
    click("Save");
    await waitFor(() => expect(menu.updateItem).toHaveBeenCalled());
    expect(menu.updateItem.mock.calls[0][1].image).toBe("");
  });
});

describe("switch and delete", () => {
  it("moves the switch at once and back again on failure", async () => {
    let fail;
    menu.updateAvailability.mockReturnValue(new Promise((_, reject) => (fail = reject)));
    await show();
    const toggle = screen.getByRole("switch", { name: "Latte availability" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(toggle).toHaveTextContent("Sold out");
    expect(menu.updateAvailability).toHaveBeenCalledWith(10, false);

    fail(new Error("offline"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not change availability.");
    expect(toggle).toHaveAttribute("aria-checked", "true");
  });

  it("deletes an item only when confirmed", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await show();
    click("Delete Latte");
    expect(confirm).toHaveBeenCalledWith("Delete Latte from the menu?");
    expect(menu.deleteItem).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    click("Delete Latte");
    await waitFor(() => expect(screen.queryByText("Latte")).toBeNull());
    expect(menu.deleteItem).toHaveBeenCalledWith(10);
  });

  it("creates and renames categories", async () => {
    await show();
    click("Add category");
    type("Arabic name", "عصاير");
    click("Save");
    await waitFor(() => expect(menu.addCategory).toHaveBeenCalledWith({ name: "عصاير", nameAr: "عصاير" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    click("Edit Bakery");
    type("Arabic name", "مخبوزات");
    click("Save");
    await waitFor(() => expect(menu.updateCategory).toHaveBeenCalledWith(2, { name: "Bakery", nameAr: "مخبوزات" }));
  });
});

describe("Arabic", () => {
  beforeEach(() => {
    localStorage.removeItem("smartcafe_lang");
    const arabicOnly = { id: 1, name: "مشروبات", nameAr: "مشروبات" };
    menu.getCategories.mockResolvedValue([arabicOnly, { id: 2, name: "مخبوزات", nameAr: "مخبوزات" }]);
    menu.getMenuItems.mockResolvedValue([{ ...latte, name: "لاتيه", category: arabicOnly }]);
    menu.deleteCategory.mockRejectedValue(httpError("category has items, move or delete them first"));
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("has no English text and translates the category delete error", async () => {
    render(
      <I18nProvider>
        <MemoryRouter>
          <MenuAdminPage />
        </MemoryRouter>
      </I18nProvider>
    );
    await screen.findAllByRole("region");
    expect(latinText()).toEqual([]);

    click("امسح مشروبات");
    expect(await screen.findByRole("alert")).toHaveTextContent("القسم فيه أصناف. انقلها أو امسحها الأول.");

    click("أضف صنف");
    click("احفظ");
    expect(screen.getByRole("dialog", { name: "صنف جديد" })).toBeInTheDocument();
    expect(latinText()).toEqual([]);
  });
});
