import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import MenuAdminPage from "../pages/MenuAdminPage";
import { I18nProvider } from "../i18n";
import { latinText } from "./latin";
import * as reads from "../services/menuService";
import * as writes from "../services/menuAdminService";
import { preparePhoto } from "../utils/image";

vi.mock("../services/menuService", () => ({ getCategories: vi.fn(), getMenuItems: vi.fn() }));
vi.mock("../services/menuAdminService", () => ({
  addCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  addItem: vi.fn(),
  updateItem: vi.fn(),
  updateAvailability: vi.fn(),
  deleteItem: vi.fn(),
  uploadImage: vi.fn(),
  getItemCosts: vi.fn(),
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
  reads.getCategories.mockResolvedValue([drinks, bakery]);
  reads.getMenuItems.mockResolvedValue([latte]);
  writes.getItemCosts.mockResolvedValue({});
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
    reads.getMenuItems.mockRejectedValueOnce(new Error("offline"));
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
    expect(writes.addItem).toHaveBeenCalledWith({
      name: "قهوة",
      nameAr: "قهوة",
      price: 45.5,
      cost: 0,
      image: "",
      available: true,
      category: { id: 1 },
      options: [],
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(reads.getMenuItems).toHaveBeenCalledTimes(2);
  });

  it("edits an item and leaves a copied English name empty", async () => {
    reads.getMenuItems.mockResolvedValue([{ ...latte, name: "لاتيه" }]);
    await show();
    click("Edit لاتيه");
    expect(screen.getByLabelText("English name (optional)")).toHaveValue("");
    expect(screen.getByLabelText("Price (EGP)")).toHaveValue("45.5");
    type("English name (optional)", "Latte");
    fireEvent.click(screen.getByRole("checkbox", { name: "Available" }));
    click("Save");

    await waitFor(() =>
      expect(writes.updateItem).toHaveBeenCalledWith(10, {
        name: "Latte",
        nameAr: "لاتيه",
        price: 45.5,
        cost: 0,
        image: "",
        available: false,
        category: { id: 1 },
        options: [],
      })
    );
  });

  it("shows, saves and clears the cost", async () => {
    writes.getItemCosts.mockResolvedValue({ 10: 12.5 });
    await show();
    const save = async (value) => {
      click("Edit Latte");
      type("Your cost (optional)Used for your profit. Guests never see it.", value);
      click("Save");
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      return writes.updateItem.mock.lastCall[1].cost;
    };
    click("Edit Latte");
    expect(screen.getByLabelText(/^Your cost/)).toHaveValue("12.5");
    click("Cancel");
    expect(await save("٢٠")).toBe(20);
    expect(await save("")).toBe(0);
    expect(await save("0")).toBe(0);
  });

  it("refuses a bad cost", async () => {
    await show();
    click("Edit Latte");
    for (const bad of ["abc", "-1", "100001", "1.234"]) {
      type("Your cost (optional)Used for your profit. Guests never see it.", bad);
      click("Save");
      expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid cost");
    }
    expect(writes.updateItem).not.toHaveBeenCalled();
  });

  it("does not send a cost when the costs could not be loaded", async () => {
    writes.getItemCosts.mockRejectedValue(new Error("offline"));
    await show();
    click("Edit Latte");
    expect(screen.queryByLabelText(/^Your cost/)).toBeNull();
    click("Save");
    await waitFor(() => expect(writes.updateItem).toHaveBeenCalled());
    expect(writes.updateItem.mock.lastCall[1]).not.toHaveProperty("cost");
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
    expect(writes.addItem).not.toHaveBeenCalled();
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
    writes.uploadImage.mockResolvedValue({ url: "/api/item/image/abc" });
    writes.addItem.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await show();
    fillNewItem();
    await pickPhoto();
    expect(writes.uploadImage).not.toHaveBeenCalled();

    click("Save");
    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    fireEvent.submit(screen.getByRole("dialog").querySelector("form"));
    await waitFor(() => expect(writes.addItem).toHaveBeenCalledTimes(1));
    expect(writes.addItem.mock.calls[0][0].image).toBe("/api/item/image/abc");
    expect(writes.uploadImage).toHaveBeenCalledTimes(1);
    finish({});
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps the values after a failed save and does not upload again", async () => {
    writes.uploadImage.mockResolvedValue({ url: "/api/item/image/abc" });
    writes.addItem.mockRejectedValueOnce(httpError("category not found")).mockResolvedValue({});
    await show();
    fillNewItem();
    await pickPhoto();
    click("Save");

    expect(await screen.findByRole("alert")).toHaveTextContent("That category was not found.");
    expect(screen.getByLabelText("Arabic name")).toHaveValue("  قهوة  ");
    expect(screen.getByLabelText("Price (EGP)")).toHaveValue("٤٥٫٥");

    click("Save");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(writes.uploadImage).toHaveBeenCalledTimes(1);
    expect(writes.addItem).toHaveBeenCalledTimes(2);
  });

  it("removes a saved photo and reports an unreadable one", async () => {
    reads.getMenuItems.mockResolvedValue([{ ...latte, image: "/api/item/image/old" }]);
    vi.stubEnv("VITE_API_BASE_URL", "");
    preparePhoto.mockRejectedValue(new Error("not an image"));
    await show();
    click("Edit Latte");
    expect(screen.getByAltText("Photo preview")).toHaveAttribute("src", "/api/item/image/old");
    fireEvent.change(screen.getByLabelText("Photo"), { target: { files: [new File(["x"], "a.txt")] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't read that photo.");
    click("Remove");
    click("Save");
    await waitFor(() => expect(writes.updateItem).toHaveBeenCalled());
    expect(writes.updateItem.mock.calls[0][1].image).toBe("");
  });
});

describe("options editor", () => {
  const fill = (group, label, value) => fireEvent.change(within(group).getByLabelText(label), { target: { value } });
  const save = async () => {
    click("Save");
    await waitFor(() => expect(writes.addItem).toHaveBeenCalled());
    return writes.addItem.mock.calls[0][0].options;
  };

  it("sends the size and extras templates with added prices", async () => {
    await show();
    fillNewItem();
    click("+ Sizes");
    click("+ Extras");
    const [sizes, extras] = screen.getAllByRole("group", { name: /^Group \d/ });
    fill(sizes, "Added price of choice 2", "١٠");
    fill(sizes, "Added price of choice 3", "0");
    fill(extras, "Added price of choice 1", "7.5");
    fireEvent.click(within(extras).getByRole("button", { name: "Remove choice 2" }));

    expect(await save()).toEqual([
      {
        name: "Size",
        nameAr: "الحجم",
        required: true,
        multiple: false,
        choices: [
          { name: "Small", nameAr: "صغير", price: 0 },
          { name: "Medium", nameAr: "وسط", price: 10 },
          { name: "Large", nameAr: "كبير", price: 0 },
        ],
      },
      { name: "Extras", nameAr: "إضافات", required: false, multiple: true, choices: [{ name: "Extra milk", nameAr: "لبن زيادة", price: 7.5 }] },
    ]);
  });

  it("keeps server ids when an item is edited", async () => {
    const options = [{ id: "g1", name: "Size", nameAr: "الحجم", required: true, multiple: false, choices: [{ id: "c1", name: "Small", nameAr: "صغير", price: 5 }] }];
    reads.getMenuItems.mockResolvedValue([{ ...latte, options }]);
    await show();
    click("Edit Latte");
    click("Add choice");
    type("Choice 2 in Arabic", "كبير");
    click("Save");
    await waitFor(() => expect(writes.updateItem).toHaveBeenCalled());
    expect(writes.updateItem.mock.calls[0][1].options).toEqual([
      { ...options[0], choices: [options[0].choices[0], { name: "كبير", nameAr: "كبير", price: 0 }] },
    ]);
  });

  it("refuses unnamed groups, unnamed choices and bad prices", async () => {
    await show();
    fillNewItem();
    click("+ Empty group");
    click("Save");
    expect(screen.getByRole("alert")).toHaveTextContent("Every group needs a name.");
    type("Group name in English", "Milk");
    click("Save");
    expect(screen.getByRole("alert")).toHaveTextContent("Every choice needs a name");
    type("Choice 1 in English", "Oat");
    type("Added price of choice 1", "10001");
    click("Save");
    expect(screen.getByRole("alert")).toHaveTextContent("from 0 to 10000");
    expect(writes.addItem).not.toHaveBeenCalled();
  });

  it("stops at 6 groups and 12 choices", async () => {
    await show();
    click("Add item");
    for (let i = 0; i < 6; i += 1) click("+ Empty group");
    expect(screen.getByRole("button", { name: "+ Sizes" })).toBeDisabled();
    const first = screen.getByRole("group", { name: "Group 1" });
    for (let i = 0; i < 11; i += 1) fireEvent.click(within(first).getByRole("button", { name: "Add choice" }));
    expect(within(first).getByRole("button", { name: "Add choice" })).toBeDisabled();
  });
});

describe("switch and delete", () => {
  it("moves the switch at once and back again on failure", async () => {
    let fail;
    writes.updateAvailability.mockReturnValue(new Promise((_, reject) => (fail = reject)));
    await show();
    const toggle = screen.getByRole("switch", { name: "Latte availability" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(toggle).toHaveTextContent("Sold out");
    expect(writes.updateAvailability).toHaveBeenCalledWith(10, false);

    fail(new Error("offline"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not change availability.");
    expect(toggle).toHaveAttribute("aria-checked", "true");
  });

  it("deletes an item only when confirmed", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await show();
    click("Delete Latte");
    expect(confirm).toHaveBeenCalledWith("Delete Latte from the menu?");
    expect(writes.deleteItem).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    click("Delete Latte");
    await waitFor(() => expect(screen.queryByText("Latte")).toBeNull());
    expect(writes.deleteItem).toHaveBeenCalledWith(10);
  });

  it("creates and renames categories", async () => {
    await show();
    click("Add category");
    type("Arabic name", "عصاير");
    click("Save");
    await waitFor(() => expect(writes.addCategory).toHaveBeenCalledWith({ name: "عصاير", nameAr: "عصاير" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    click("Edit Bakery");
    type("Arabic name", "مخبوزات");
    click("Save");
    await waitFor(() => expect(writes.updateCategory).toHaveBeenCalledWith(2, { name: "Bakery", nameAr: "مخبوزات" }));
  });
});

describe("Arabic", () => {
  beforeEach(() => {
    localStorage.removeItem("smartcafe_lang");
    const arabicOnly = { id: 1, name: "مشروبات", nameAr: "مشروبات" };
    reads.getCategories.mockResolvedValue([arabicOnly, { id: 2, name: "مخبوزات", nameAr: "مخبوزات" }]);
    reads.getMenuItems.mockResolvedValue([{ ...latte, name: "لاتيه", category: arabicOnly }]);
    writes.deleteCategory.mockRejectedValue(httpError("category has items, move or delete them first"));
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
