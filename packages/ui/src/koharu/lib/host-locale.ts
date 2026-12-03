"use client";

import { createContext, useContext } from "react";

/**
 * The editor speaks the locale of its host: it reads the active locale and its messages (the
 * `koharu` namespace) from the host's `IntlProvider`, and the host owns the locales it offers
 * and the switch between them. The editor keeps no locale of its own.
 */
export interface HostLocales {
  /** The native name of each locale the host speaks, keyed by locale code, in display order. */
  names: Readonly<Record<string, string>>;
  /** Switches the host (and so the editor) to `locale`. */
  change: (locale: string) => void;
}

export const HostLocaleContext = createContext<HostLocales | null>(null);

/** The host's locales and switch, or `null` when the host offers no choice. */
export function useHostLocales(): HostLocales | null {
  return useContext(HostLocaleContext);
}
