import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { TwoFactorSection } from "./two-factor-section";

const m = vi.hoisted(() => ({
  accounts: [{ providerId: "credential" }] as { providerId: string }[],
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/queries/use-list-accounts", () => ({
  default: () => ({ data: m.accounts }),
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { twoFactor: { enable: vi.fn(), disable: vi.fn() } },
}));
vi.mock("@/lib/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("./two-factor-setup-dialog", () => ({
  TwoFactorSetupDialog: ({ open }: { open: boolean }) =>
    open ? <div>setup-dialog</div> : null,
}));

afterEach(() => {
  cleanup();
  m.accounts = [{ providerId: "credential" }];
});

describe("TwoFactorSection", () => {
  it("offers to enable and opens the setup dialog", () => {
    render(<TwoFactorSection enabled={false} refetchUser={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:informationPage.twoFactor.enable",
      }),
    );
    expect(screen.getByText("setup-dialog")).toBeTruthy();
  });

  it("offers to disable when already enabled", () => {
    render(<TwoFactorSection enabled refetchUser={vi.fn()} />);
    expect(
      screen.getByRole("button", {
        name: "settings:informationPage.twoFactor.disable",
      }),
    ).toBeTruthy();
  });

  it("is hidden for accounts without a password", () => {
    m.accounts = [{ providerId: "github" }];
    const { container } = render(
      <TwoFactorSection enabled={false} refetchUser={vi.fn()} />,
    );
    expect(container.textContent).toBe("");
  });
});
