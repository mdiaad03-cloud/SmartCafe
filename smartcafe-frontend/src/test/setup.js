import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach } from "vitest";
import { cleanup } from "@testing-library/react";

beforeEach(() => {
  localStorage.clear();
  // Existing tests are written in English; Arabic tests remove this.
  localStorage.setItem("smartcafe_lang", "en");
});

afterEach(() => {
  cleanup();
});
