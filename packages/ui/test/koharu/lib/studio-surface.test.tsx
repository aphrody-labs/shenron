// SPDX-License-Identifier: MIT OR Apache-2.0
// The editor is Shenron Studio in a browser tab: no window buttons, the host locale drives its
// language and no visible text names the internal code name.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "bun:test";
import type { ReactNode } from "react";

import { StartupView } from "@aphrody/shenron-ui/koharu/components/app/StartupView";
import { SettingsPage } from "@aphrody/shenron-ui/koharu/components/preferences/SettingsPage";
import { HostLocaleContext, type HostLocales } from "@aphrody/shenron-ui/koharu/lib/host-locale";
import { useKoharuStore } from "@aphrody/shenron-ui/koharu/lib/store";

import { KoharuIntl, type SiteLocale, message } from "../intl";

afterEach(cleanup);

function inLocale(locale: SiteLocale, host: HostLocales | null = null) {
  return function Host({ children }: { children: ReactNode }) {
    return (
      <KoharuIntl locale={locale}>
        <HostLocaleContext.Provider value={host}>{children}</HostLocaleContext.Provider>
      </KoharuIntl>
    );
  };
}

describe("startup screen", () => {
  it("opens in a browser tab without window buttons", () => {
    render(<StartupView />);
    expect(screen.getByRole("heading", { name: "Preparing Shenron Studio" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Minimize" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  });
});

describe("host locale", () => {
  it("speaks the locale of the host IntlProvider, with the host catalogue", () => {
    for (const locale of ["fr", "en", "ja"] as const) {
      const view = render(<StartupView />, { wrapper: inLocale(locale) });
      expect(
        screen.getByRole("heading", { name: message(locale, "startup.title") }),
        locale,
      ).toBeInTheDocument();
      view.unmount();
    }
    expect(message("ja", "start.title")).toBe("プロジェクト");
    expect(message("fr", "startup.opening")).toBe("Ouverture de Shenron Studio…");
  });

  it("switches the host locale from the editor settings, listing the host locales", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    useKoharuStore.setState({ settingsOpen: true });
    render(<SettingsPage />, {
      wrapper: inLocale("ja", {
        names: { fr: "Français", ja: "日本語", en: "English" },
        change,
      }),
    });

    const language = screen.getByRole("combobox", {
      name: message("ja", "settings.appearance.language"),
    });
    expect(language).toHaveTextContent("日本語");
    await user.click(language);
    await user.click(await screen.findByRole("option", { name: "Français" }));
    expect(change).toHaveBeenCalledWith("fr");
  });

  it("offers no language choice when the host has none", () => {
    useKoharuStore.setState({ settingsOpen: true });
    render(<SettingsPage />);
    expect(screen.queryByRole("combobox", { name: "Language" })).not.toBeInTheDocument();
  });
});

describe("product name", () => {
  it("ships French, English and Japanese complete", () => {
    for (const locale of ["fr", "en", "ja"] as const) {
      expect(message(locale, "app.name"), locale).toBe("Shenron Studio");
    }
  });
});
