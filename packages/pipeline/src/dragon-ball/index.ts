// SPDX-License-Identifier: Apache-2.0
/** Bun product policy; acquisition and portable parsing remain owned by Shenron Web. */
export { enrichCatalogue, validateCatalogue } from "./catalogue";
export type { DragonBallCatalogue, CatalogueCollection, CatalogueVolume } from "./catalogue";
export { enrichDragonBallCatalogue } from "./enrichment";
export type { CatalogueDepositOptions } from "./enrichment";
export { importDragonBallCovers, createPostgresCoverAssetPort } from "./assets";
export type { CoverImportOptions, CoverAssetPort, CoverAssetRecord } from "./assets";
export { importDragonBallManga, createPostgresMangaEditorialPort } from "./manga";
export type { MangaImportOptions, MangaEditorialPort, MangaVolume, MangaChapter } from "./manga";
export {
  DRAGON_BALL_DATASET_FAMILIES,
  sourceManifestSchema,
  sourceCatalogSchema,
  datasetManifestSchema,
  datasetCatalogSchema,
  verifySource,
  verifyDataset,
  auditCatalog,
  auditDatasetCoverage,
} from "./source-coverage";
export { loadDatasetInventory, resolveDatasetEditorialFreeze } from "./dataset-inventory";
export {
  approvedTrainingDatasetCatalogSchema,
  createApprovedTrainingDatasetPort,
} from "./training-dataset";
export {
  DragonBallAutomation,
  AutomationBlocked,
  createNativeCollectionPort,
  createNativeRagPorts,
} from "./automation";
export type {
  AutomationStage,
  AutomationContext,
  AutomationInput,
  AutomationCheckpoint,
  CollectionPlan,
  CollectionProof,
  RagProof,
  RetrievalProof,
  PreparedDataset,
  TrainingArtifact,
  HeldoutProof,
  DragonBallAutomationPorts,
  StageOutcome,
} from "./automation";
export type {
  DatasetInventory,
  DatasetInventoryOptions,
  DatasetUnavailable,
} from "./dataset-inventory";
export type {
  SourceManifest,
  DatasetManifest,
  VerifiedDataset,
  CoverageGap,
} from "./source-coverage";
export {
  discoverTechniqueImages,
  eligibleTechniqueImageUrl,
  techniqueDocumentsFromNativeWiki,
  techniqueDocumentsFromNativeCrawl,
  techniqueDocumentsFromNativeMarkdown,
  techniqueDocumentsFromEditorialArticles,
} from "./technique-images";
export type {
  TechniqueImageIdentity,
  TechniqueImageDocument,
  TechniqueImageCandidate,
} from "./technique-images";
export {
  BunWebSessionPool,
  classifyMediaUrlNative,
  compressSnapshotZstd,
  decompressBytesNative,
  decompressSnapshotZstd,
  detectBunWebCapabilities,
  extractHtmlWithRewriter,
  fetchWithBunWebView,
  inspectImageNative,
  isFandomByUrlPattern,
  parseStructuredPayload,
  prewarmOrigins,
  startHarvesterApiServer,
} from "./bun-web-runtime";
export type {
  BunSessionResponse,
  BunWebCapabilities,
  HarvesterServerOptions,
  RewrittenHtmlSignals,
} from "./bun-web-runtime";
export {
  canonicalizeUrl,
  classifyDragonBallDocument,
  computeSimHash64,
  cosineSimilarity,
  createOptionalMlEmbedder,
  detectLanguage,
  DRAGON_BALL_SEMANTIC_PROTOTYPES,
  hammingDistance64,
  inferCountry,
  isAllowedWorldwideUrl,
} from "./ml-classifier";
export type {
  ClassificationInput,
  ClassificationResult,
  DenseEmbedder,
  HarvestCategory,
} from "./ml-classifier";
export {
  CONNECTOR_NAMES,
  DEFAULT_WIKI_LANGS,
  DEFAULT_WORLD_QUERIES,
  parseRssOrAtomXml,
  parseSitemapXml,
  runWorldwideDiscovery,
} from "./world-connectors";
export type {
  ConnectorName,
  ConnectorReport,
  DiscoveredCandidate,
  DiscoveryOptions,
} from "./world-connectors";
export {
  claimFrontierBatch,
  classifyMediaKind,
  enqueueCandidates,
  exportRagCorpusJsonl,
  extractHtmlSignals,
  FETCH_TIERS,
  getHarvesterStats,
  isChallengePage,
  openHarvesterDb,
  recoverStaleLeases,
  runUnifiedDragonBallHarvester,
  syncDocumentsToPostgres,
} from "./unified-harvester";
export type {
  FetchTier,
  FrontierJob,
  HarvesterOptions,
  HarvesterReport,
  HarvesterStats,
} from "./unified-harvester";
