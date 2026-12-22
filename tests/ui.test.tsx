import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import LandingPage from "@/app/page";
import RegisterPage from "@/app/(auth)/register/page";
import LoginPage from "@/app/(auth)/login/page";
import ForgotPasswordPage from "@/app/(auth)/forgot-password/page";
import ResetPasswordPage from "@/app/(auth)/reset-password/page";
import { AppProvider } from "@/components/providers/app-provider";
import { SafetyBanner } from "@/components/layout/safety-banner";

let searchParamsMock = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => searchParamsMock,
}));

// Stub matchMedia for jsdom
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});

describe("UI Components Smoke & Auth Form Tests", () => {
  const assignMock = vi.fn();
  const originalLocation = window.location;

  beforeEach(() => {
    searchParamsMock = new URLSearchParams();
    assignMock.mockReset();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: assignMock },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("renders LandingPage with primary CTAs and safety notice", () => {
    render(<LandingPage />);
    expect(screen.getByText(/Never navigate medication routines/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Create Free Account/i })).toBeInTheDocument();
    expect(screen.getByText(/Medical Safety Notice/i)).toBeInTheDocument();
  });

  it("renders SafetyBanner with medical disclaimer inside AppProvider", () => {
    render(
      <AppProvider>
        <SafetyBanner />
      </AppProvider>
    );
    expect(
      screen.getByText(/medication reminder and tracking tool only/i)
    ).toBeInTheDocument();
  });

  it("validates and submits RegisterPage cleanly", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ user: { id: "u1" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<RegisterPage />);

    // Submit empty form -> validation errors appear
    fireEvent.click(screen.getByRole("button", { name: /Create Account/i }));
    expect(await screen.findByText(/Full name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/Explicit consent is required/i)).toBeInTheDocument();

    // Fill valid fields
    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: "Aarav Sharma" },
    });
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: "aarav@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: "Password1" },
    });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), {
      target: { value: "Password1" },
    });
    fireEvent.click(screen.getByRole("checkbox"));

    fireEvent.click(screen.getByRole("button", { name: /Create Account/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/auth/register",
        expect.objectContaining({ method: "POST" })
      );
      expect(assignMock).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("displays server errors and redirects cleanly on LoginPage", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: "Invalid email or password" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ user: { id: "u1" } }),
      });
    vi.stubGlobal("fetch", fetchMock);

    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: "WrongPass1" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Sign In/i }));

    expect(await screen.findByText(/Invalid email or password/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Sign In/i }));
    await waitFor(() => {
      expect(assignMock).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("renders dev reset link on ForgotPasswordPage when SMTP is unconfigured", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        emailConfigured: false,
        emailSent: false,
        devResetPath: "/reset-password?token=abc1234567890",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<ForgotPasswordPage />);
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: "aarav@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Reset Link/i }));

    const link = await screen.findByRole("link", { name: /Continue to Reset Password/i });
    expect(link).toHaveAttribute("href", "/reset-password?token=abc1234567890");
  });

  it("submits token from URL on ResetPasswordPage", async () => {
    searchParamsMock = new URLSearchParams("token=validtoken123456");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<ResetPasswordPage />);
    fireEvent.change(screen.getByLabelText(/^New Password$/i), {
      target: { value: "NewPass123" },
    });
    fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
      target: { value: "NewPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Update Password/i }));

    expect(await screen.findByText(/Password updated/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/reset-password",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining("validtoken123456"),
      })
    );
  });
});
