/**
 * Base PostgreSQL des tests d'intégration : uniquement celle que nomme `SHENRON_TEST_DATABASE_URL`
 * (comme les tests `*.live.test.ts`), jamais le `DATABASE_URL` ambiant d'un shell d'opérateur, qui
 * peut viser une autre base que celle du site. Quand elle est nommée, le code testé la lit aussi
 * par `DATABASE_URL` ; sinon les tests qui en dépendent sont ignorés.
 */
export const testDatabaseUrl: string | undefined =
  process.env.SHENRON_TEST_DATABASE_URL?.trim() || undefined;

if (testDatabaseUrl) process.env.DATABASE_URL = testDatabaseUrl;
