// SPDX-License-Identifier: Apache-2.0
/**
 * Root entry: native Bun.SQL `createDb` / `closeDb`, config helpers and `schema`.
 * Runtime class: `bun`.
 */
import * as schema from "./schema";

export * from "./config";
export { schema };
export {
  closeDb,
  createBunDb,
  createBunSql,
  createDb,
  type BunSqlOptions,
  type CreateBunDbOptions,
  type CreateDbOptions,
  type PgClientOptions,
  type ShenronBunDb,
  type ShenronDb,
  type ShenronFullBunDb,
  type ShenronFullDb,
} from "./bun-sql";
