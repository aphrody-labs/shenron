/**
 * Labels of the database tables and columns shown by the admin editors
 * (`/admin/database/[table]`, the wiki studio, the history and the worklist).
 *
 * The text has one owner, the catalogue: `admin.database.tables.<table>` and
 * `admin.database.columns.<column>` (column ids in camelCase; a snake_case id
 * reads the same entry). This module only maps an identifier to its key, with
 * a translator scoped to `admin.database`
 * (`useTranslations("admin.database")` or `getTranslations("admin.database")`).
 */

/** The part of a next-intl translator these helpers use. */
export interface DbLabelText {
  (key: string): string;
  has(key: string): boolean;
}

/** `name_ja` and `nameJa` share one catalogue entry. */
function columnId(column: string): string {
  return column.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

/** Label of a table; an unknown table shows its identifier. */
export function tableLabel(t: DbLabelText, table: string): string {
  const key = `tables.${table}`;
  return t.has(key) ? t(key) : table;
}

/** Label of a column; an unknown column shows its identifier spaced out. */
export function columnLabel(t: DbLabelText, column: string): string {
  const key = `columns.${columnId(column)}`;
  return t.has(key)
    ? t(key)
    : column
        .replace(/_/g, " ")
        .replace(/([A-Z])/g, " $1")
        .trim();
}
