// SPDX-License-Identifier: Apache-2.0

/**
 * Named date and number formats, shared by the server request config (`getFormatter`) and the
 * client provider (`useFormatter`), so `format.dateTime(at, "short")` prints the same shape in
 * every locale and on both sides. The locale itself always comes from next-intl.
 */
import type { Formats } from "next-intl";

export const formats = {
  dateTime: {
    /** `5 oct. 2026` / `Oct 5, 2026` / `2026年10月5日` */
    short: { day: "numeric", month: "short", year: "numeric" },
    /** `5 octobre 2026` */
    long: { day: "numeric", month: "long", year: "numeric" },
    /** `octobre 2026` */
    monthYear: { month: "long", year: "numeric" },
    /** `5 oct.` */
    dayMonth: { day: "numeric", month: "short" },
    /** `5 oct. 2026, 14:05` */
    shortDateTime: {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    },
    /** `5 oct., 14:05` (feeds, logs of the current year) */
    dayMonthTime: { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
    /** `05/10/2026 14:05:09` (logs, audit trails) */
    dateTimeSeconds: { dateStyle: "short", timeStyle: "medium" },
    /** `14:05` */
    time: { hour: "2-digit", minute: "2-digit" },
    /** `14:05:09` */
    timeSeconds: { hour: "2-digit", minute: "2-digit", second: "2-digit" },
  },
  number: {
    /** `12,5` / `12.5`: at most two decimals. */
    decimal: { maximumFractionDigits: 2 },
  },
} satisfies Formats;

declare module "next-intl" {
  interface AppConfig {
    Formats: typeof formats;
  }
}
