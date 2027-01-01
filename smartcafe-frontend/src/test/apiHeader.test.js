import { expect, test } from "vitest";
import api from "../services/api";

// Echoes the request headers back instead of going to the network.
const echo = async (config) => ({ data: config.headers, status: 200, statusText: "OK", headers: {}, config });
const sentToken = async () => (await api.get("/api/cart/1", { adapter: echo })).data["X-Session-Token"];

test("sends X-Session-Token only when the stored session has one", async () => {
  expect(await sentToken()).toBeUndefined();

  localStorage.setItem("smartcafe_session", "{broken");
  expect(await sentToken()).toBeUndefined();

  localStorage.setItem("smartcafe_session", JSON.stringify({ sessionId: 1 }));
  expect(await sentToken()).toBeUndefined();

  localStorage.setItem("smartcafe_session", JSON.stringify({ sessionId: 1, sessionToken: "secret" }));
  expect(await sentToken()).toBe("secret");
});
