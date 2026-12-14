import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import LandingPage from "@/app/page";
import { AppProvider } from "@/components/providers/app-provider";
import { SafetyBanner } from "@/components/layout/safety-banner";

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

describe("UI Components Smoke Tests", () => {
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
});
