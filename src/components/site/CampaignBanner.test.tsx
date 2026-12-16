import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CampaignBanner } from "./CampaignBanner";
import type { Campaign } from "@/config/campaigns";

const campaign: Campaign = {
  id: "test", enabled: true, eyebrow: "Teste", headline: "Campanha teste", couponCode: "TESTE",
  expiresAt: "2030-01-01T00:00:02Z", whatsappMessage: "Teste", bullets: [],
  theme: { primary: "#041A38", secondary: "#FFFF00", accent: "#FFFFFF", onPrimary: "#FFFFFF" },
};
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe("campaign render order", () => {
  it("handles enabling and disabling without changing hook order", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2030-01-01T00:00:00Z"));
    const { rerender } = render(<CampaignBanner campaign={{ ...campaign, enabled: false }} />);
    expect(screen.queryByRole("heading", { name: "Campanha teste" })).not.toBeInTheDocument();
    rerender(<CampaignBanner campaign={campaign} />);
    expect(screen.getByRole("heading", { name: "Campanha teste" })).toBeInTheDocument();
    rerender(<CampaignBanner campaign={{ ...campaign, enabled: false }} />);
    expect(screen.queryByRole("heading", { name: "Campanha teste" })).not.toBeInTheDocument();
  });
  it("expires while open without crashing the surrounding page", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2030-01-01T00:00:00Z"));
    render(<><p>Página aberta</p><CampaignBanner campaign={campaign} /></>);
    expect(screen.getByRole("heading", { name: "Campanha teste" })).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(3000); });
    expect(screen.queryByRole("heading", { name: "Campanha teste" })).not.toBeInTheDocument();
    expect(screen.getByText("Página aberta")).toBeInTheDocument();
  });
});