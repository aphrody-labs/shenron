/**
 * Routes de l'API du bot — données de documentation extraites de la page.
 *
 * Elles vivent dans un module séparé parce que `/api-docs` est devenue une page
 * PUBLIQUE (documentation de l'API agents) dont ces tableaux ne sont que la
 * partie réservée au staff : les garder dans le composant mélangeait 160 lignes
 * de données avec la mise en page.
 *
 * `descKey` : description de la route, `admin.apiDocs.botRoutes.<descKey>` dans les catalogues.
 */
export const PUBLIC_ROUTES = [
  {
    method: "GET",
    path: "/api/public/user/:discordId",
    descKey: "publicUser",
  },
  {
    method: "GET",
    path: "/api/public/shop",
    descKey: "publicShop",
  },
  {
    method: "GET",
    path: "/api/public/leaderboard?limit=100&enrich=1",
    descKey: "publicLeaderboard",
  },
  {
    method: "GET",
    path: "/api/public/stats",
    descKey: "publicStats",
  },
  {
    method: "GET",
    path: "/api/public/personas",
    descKey: "publicPersonas",
  },
  {
    method: "GET",
    path: "/api/public/commands",
    descKey: "publicCommands",
  },
  {
    method: "GET",
    path: "/api/public/wiki/characters",
    descKey: "publicWikiCharacters",
  },
  {
    method: "GET",
    path: "/api/public/wiki/characters/:id",
    descKey: "publicWikiCharacter",
  },
  {
    method: "GET",
    path: "/api/public/wiki/planets",
    descKey: "publicWikiPlanets",
  },
  {
    method: "GET",
    path: "/api/public/wiki/planets/:id",
    descKey: "publicWikiPlanet",
  },
  {
    method: "GET",
    path: "/api/public/profile/:id/card.png",
    descKey: "publicProfileCard",
  },
  {
    method: "GET",
    path: "/api/public/profile/:id/scan.png",
    descKey: "publicProfileScan",
  },
];

export const ADMIN_ROUTES = [
  {
    method: "GET",
    path: "/api/bots",
    descKey: "bots",
  },
  {
    method: "GET",
    path: "/api/bots/:id/commands",
    descKey: "botCommands",
  },
  {
    method: "GET",
    path: "/api/bots/:id/guild/roles",
    descKey: "botGuildRoles",
  },
  {
    method: "GET",
    path: "/api/cron",
    descKey: "cron",
  },
  {
    method: "POST",
    path: "/api/cron/:name/trigger",
    descKey: "triggerCron",
  },
  {
    method: "GET",
    path: "/api/services",
    descKey: "services",
  },
  {
    method: "POST",
    path: "/api/services/:service/:action",
    descKey: "invokeService",
  },
  {
    method: "GET",
    path: "/api/database/tables",
    descKey: "databaseTables",
  },
  {
    method: "GET/PUT/DELETE",
    path: "/api/database/:table[/:id]",
    descKey: "databaseTable",
  },
  {
    method: "GET",
    path: "/api/economy/leaderboard?limit=50",
    descKey: "economyLeaderboard",
  },
  {
    method: "POST",
    path: "/api/economy/give",
    descKey: "economyGive",
  },
  { method: "POST", path: "/api/economy/set", descKey: "economySet" },
  {
    method: "GET",
    path: "/api/audit/logs?limit=50",
    descKey: "auditLogs",
  },
  { method: "GET", path: "/api/giveaways", descKey: "giveaways" },
  {
    method: "POST",
    path: "/api/giveaways/:id/end",
    descKey: "endGiveaway",
  },
  {
    method: "GET",
    path: "/api/discord/{channels,roles,members,guild}",
    descKey: "discord",
  },
  {
    method: "GET",
    path: "/api/canvas/profile/:userId",
    descKey: "canvasProfile",
  },
  { method: "GET", path: "/api/canvas/scouter/:userId", descKey: "canvasScouter" },
  {
    method: "GET",
    path: "/api/health/{check,usage,host,monitoring,logs,latency}",
    descKey: "health",
  },
  {
    method: "GET",
    path: "/api/a2a/events",
    descKey: "a2aEvents",
  },
  {
    method: "POST",
    path: "/api/a2a/jsonrpc",
    descKey: "a2aJsonRpc",
  },
];
