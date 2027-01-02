import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

import api from "../services/api";
import LoginPage from "../pages/LoginPage";
import SignupPage from "../pages/SignupPage";
import AdminRoute from "../components/AdminRoute/AdminRoute";
import { BOOKING_ROLES, getRole, isAdmin, STAFF_ROLES, SUPER_ROLES } from "../services/authService";

vi.mock("../services/api", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

// A JWT-shaped token whose payload only needs an "exp" for the client check.
const fakeToken = (seconds) => `header.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds })).replace(/=+$/, "")}.sig`;
const signIn = (role, seconds = 3600) => {
  localStorage.setItem("smartcafe_token", fakeToken(seconds));
  localStorage.setItem("smartcafe_role", role);
};
const httpError = (status, error) => Object.assign(new Error(String(status)), { response: { status, data: { error } } });
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

const show = (start, roles) =>
  render(
    <MemoryRouter initialEntries={[start]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/dashboard" element={<AdminRoute roles={STAFF_ROLES}><p>Orders board</p></AdminRoute>} />
        <Route path="/super" element={<AdminRoute roles={SUPER_ROLES}><p>Platform page</p></AdminRoute>} />
        <Route path="/dashboard/menu" element={<AdminRoute roles={roles}><p>Secret page</p></AdminRoute>} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => vi.resetAllMocks());

describe("login", () => {
  it("has labelled fields and a link to sign up", () => {
    show("/login");
    expect(screen.getByRole("heading", { name: "Sign in to your place" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
    expect(screen.getByRole("link", { name: "Register your place" })).toHaveAttribute("href", "/signup");
  });

  it("shows an error and saves nothing when the login fails", async () => {
    api.post.mockRejectedValueOnce(httpError(401));
    show("/login");
    type("Email", "a@b.co");
    type("Password", "wrong");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
    expect(api.post).toHaveBeenCalledWith("/api/auth/login", { email: "a@b.co", password: "wrong" });
    expect(localStorage.getItem("smartcafe_token")).toBeNull();
  });

  it.each([
    ["ADMIN", "/login", "Orders board"],
    ["CASHIER", "/login", "Orders board"],
    ["BARISTA", "/login", "Orders board"],
    ["SUPER_ADMIN", "/login", "Platform page"],
    ["SUPER_ADMIN", "/dashboard", "Orders board"],
  ])("sends %s from %s to the right page", async (role, start, page) => {
    const token = fakeToken(3600);
    api.post.mockResolvedValueOnce({ data: { token, email: "a@b.co", name: "A", role, cafe: { slug: "demo" } } });
    show(start);
    type("Email", "a@b.co");
    type("Password", "right-one");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(page)).toBeInTheDocument();
    expect(localStorage.getItem("smartcafe_token")).toBe(token);
    expect(localStorage.getItem("smartcafe_role")).toBe(role);
  });
});

describe("already signed in", () => {
  it.each([["ADMIN", "Orders board"], ["SUPER_ADMIN", "Platform page"]])("%s skips the login page", (role, page) => {
    signIn(role);
    show("/login");
    expect(screen.getByText(page)).toBeInTheDocument();
  });
});

describe("role guard", () => {
  it("sends signed-out visitors and expired tokens to the login page", () => {
    signIn("ADMIN", -60);
    expect(getRole()).toBeNull();
    show("/dashboard");
    expect(screen.getByRole("heading", { name: "Sign in to your place" })).toBeInTheDocument();
  });

  it("sends staff without the role to the orders board", () => {
    signIn("BARISTA");
    show("/dashboard/menu", BOOKING_ROLES);
    expect(screen.queryByText("Secret page")).toBeNull();
    expect(screen.getByText("Orders board")).toBeInTheDocument();
  });

  it("lets owners and the platform owner in", () => {
    signIn("SUPER_ADMIN");
    expect(isAdmin()).toBe(true);
    show("/dashboard/menu");
    expect(screen.getByText("Secret page")).toBeInTheDocument();
  });
});

describe("signup", () => {
  const fill = (patch = {}) => {
    const values = { "Cafe or restaurant name": " Demo ", "Your name": "Mona", "Mobile number": "01012345678", Email: "m@demo.co", Password: "password1", ...patch };
    Object.entries(values).forEach(([label, value]) => type(label, value));
  };
  const submit = () => fireEvent.click(screen.getByRole("button", { name: "Start the free trial" }));

  it("validates before sending", () => {
    show("/signup");
    submit();
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the cafe or restaurant name.");
    fill({ Password: "short" });
    submit();
    expect(screen.getByRole("alert")).toHaveTextContent("8 to 72");
    fill({ "Mobile number": "12ab" });
    submit();
    expect(screen.getByRole("alert")).toHaveTextContent("valid mobile number");
    expect(api.post).not.toHaveBeenCalled();
  });

  it("keeps the honeypot out of reach and sends it", async () => {
    api.post.mockResolvedValueOnce({ data: { token: fakeToken(3600), email: "m@demo.co", name: "Mona", role: "ADMIN" } });
    show("/signup");
    const trap = document.querySelector('input[name="website"]');
    expect(trap).toHaveAttribute("tabindex", "-1");
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull();
    fill();
    submit();
    expect(await screen.findByText("Orders board")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/api/signup", {
      cafeName: "Demo",
      ownerName: "Mona",
      phone: "01012345678",
      email: "m@demo.co",
      password: "password1",
      website: "",
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    [409, "email already used", "That email is already used."],
    [429, "too many requests", "Too many requests."],
    [400, "bad request", "Could not register your place."],
  ])("explains a %s", async (status, error, message) => {
    api.post.mockRejectedValueOnce(httpError(status, error));
    show("/signup");
    fill();
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    await waitFor(() => expect(screen.getByRole("button", { name: "Start the free trial" })).toBeEnabled());
  });
});
