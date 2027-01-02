import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach } from "vitest";
import { cleanup, configure } from "@testing-library/react";

// The first render of the whole app can take more than a second on a busy machine.
configure({ asyncUtilTimeout: 5000 });

beforeEach(() => {
  localStorage.clear();
  // Existing tests are written in English; Arabic tests remove this.
  localStorage.setItem("smartcafe_lang", "en");
});

afterEach(() => {
  cleanup();
});
