// SPDX-License-Identifier: Apache-2.0
import { ShenronComputeClient } from "@aphrody/shenron-pipeline/shenron/compute";
import {
  crawlIngestPolicySchema,
  nativeDocumentSchema,
  projectNativeCrawl,
  readNativeCrawlDocuments,
} from "@aphrody/shenron-pipeline/dragon-ball/crawl-ingest";

export interface SourceDeliveryConfig {
  rag?: {
    productOrigin: string;
    probeQuery: string;
    expectedSourceUrl: string;
    requireVectors?: boolean;
  };
  timeoutMs?: number;
}
export interface SourceDeliveryPlan {
  configDigest: string;
}
export interface SourceDeliveryReceipt {
  complete: true;
  ragDocuments: number;
  productRetrievalVerified: boolean;
  canonicalPromotions: 0;
  trainingEnabled: false;
}
export interface SourceDeliveryPorts {
  signal?: AbortSignal;
  compute?: Pick<ShenronComputeClient, "ragIngest">;
  fetcher?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}
const digest = (value: string | Uint8Array) =>
  new Bun.CryptoHasher("sha256").update(value).digest("hex");
function validate(config: SourceDeliveryConfig) {
  if (!config.rag) throw new Error("An explicit delivery stage is required");
  const timeout = config.timeoutMs ?? 300000;
  if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 1800000)
    throw new Error("Invalid delivery deadline");
  if (config.rag) {
    const origin = publicUrl(config.rag.productOrigin);
    if (
      origin.origin !== config.rag.productOrigin ||
      !config.rag.probeQuery.trim() ||
      config.rag.probeQuery.length > 500
    )
      throw new Error("Explicit product retrieval probe required");
    publicUrl(config.rag.expectedSourceUrl);
  }
  return timeout;
}
function publicUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.hash)
    throw new Error("Public HTTPS delivery URL required");
  return url;
}
async function boundedBody(response: Response, max = 2 * 1024 * 1024) {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > max) throw new Error("Delivery response exceeds bound");
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return body;
}
export async function prepareDelivery(
  config: SourceDeliveryConfig,
  signal?: AbortSignal,
  ports: SourceDeliveryPorts = {},
): Promise<SourceDeliveryPlan> {
  validate(config);
  (signal ?? ports.signal)?.throwIfAborted();
  return { configDigest: digest(JSON.stringify(config)) };
}
export async function deliver(
  config: SourceDeliveryConfig,
  context: {
    input: string;
    policy: unknown;
    plan: SourceDeliveryPlan;
    databaseVerified: boolean;
    cdnVerified: boolean;
    ragEligibleUrls?: string[];
    verifyOnly?: boolean;
    receipt?: SourceDeliveryReceipt;
  },
  ports: SourceDeliveryPorts = {},
): Promise<SourceDeliveryReceipt> {
  const timeoutMs = validate(config);
  if (!context.databaseVerified || !context.cdnVerified)
    throw new Error("Database and CDN verification must precede delivery");
  if (context.plan.configDigest !== digest(JSON.stringify(config)))
    throw new Error("Delivery plan changed");
  if (
    context.verifyOnly &&
    (!context.receipt?.complete ||
      context.receipt.canonicalPromotions !== 0 ||
      context.receipt.trainingEnabled !== false ||
      (config.rag && !context.receipt.productRetrievalVerified))
  )
    throw new Error("A completed delivery receipt is required for verification");
  const signal = ports.signal
    ? AbortSignal.any([ports.signal, AbortSignal.timeout(timeoutMs)])
    : AbortSignal.timeout(timeoutMs);
  signal.throwIfAborted();
  const fetcher = ports.fetcher ?? fetch;
  const boundedFetch: typeof fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const requestSignal = input instanceof Request ? input.signal : undefined;
      const signals = [signal, init?.signal, requestSignal].filter(
        (item): item is AbortSignal => !!item,
      );
      const response = await fetcher(input, {
        ...init,
        signal: AbortSignal.any(signals),
        redirect: "error",
      });
      return new Response(await boundedBody(response), {
        status: response.status,
        headers: response.headers,
      });
    },
    { preconnect: fetch.preconnect },
  );
  let ragDocuments = 0;
  let productRetrievalVerified = false;
  if (config.rag) {
    const policy = crawlIngestPolicySchema.parse(context.policy);
    if (!context.ragEligibleUrls)
      throw new Error("Registry readback must identify eligible RAG sources");
    const eligible = new Set(context.ragEligibleUrls);
    const compute = context.verifyOnly
      ? undefined
      : (ports.compute ?? new ShenronComputeClient({ fetcher: boundedFetch }));
    let probeSourceId: string | undefined;
    let probePresent = false;
    // Validate the complete export before the first RAG mutation.
    for await (const value of readNativeCrawlDocuments(context.input, signal)) {
      const document = nativeDocumentSchema.parse(value);
      const record = projectNativeCrawl(document, policy)[0];
      if (record && eligible.has(record.url)) {
        const source = policy.sources.find(
          (candidate) => candidate.domain === document.source_domain,
        );
        if (!source?.rights.ragPermitted)
          throw new Error("Reviewed RAG rights are required for each eligible corpus source");
        if (Buffer.byteLength(document.payload.body_markdown) > 512 * 1024)
          throw new Error("RAG source exceeds owner content bound");
        if (record.url === config.rag.expectedSourceUrl) probePresent = true;
      }
      if (++ragDocuments > 100000) throw new Error("RAG document budget exceeded");
    }
    if (!probePresent) throw new Error("Expected RAG probe source absent");
    ragDocuments = 0;
    for await (const value of readNativeCrawlDocuments(context.input, signal)) {
      const document = nativeDocumentSchema.parse(value);
      const record = projectNativeCrawl(document, policy)[0];
      if (!record || !eligible.has(record.url)) continue;
      const sourceId = `shenron:pg:native_crawl:${digest(record.url).slice(0, 24)}:0`;
      if (compute) {
        const result = await compute.ragIngest({
          sourceId,
          originSourceId: sourceId,
          url: record.url,
          title: record.title,
          content: document.payload.body_markdown.replaceAll("\0", "").trim(),
          kind: record.kind,
        });
        if (
          !result.indexed ||
          result.sourceId !== sourceId ||
          (config.rag.requireVectors !== false && !result.vectorIndexed)
        )
          throw new Error("RAG owner did not confirm indexing");
      }
      ragDocuments++;
      if (record.url === config.rag.expectedSourceUrl) probeSourceId = sourceId;
    }
    if (!ragDocuments || !probeSourceId) throw new Error("Expected RAG probe source absent");
    const url = new URL("/api/public/rag/search", config.rag.productOrigin);
    url.search = new URLSearchParams({
      q: config.rag.probeQuery,
      sourceId: probeSourceId,
      limit: "25",
    }).toString();
    const response = await boundedFetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error("Product RAG probe failed");
    const result: unknown = await response.json();
    if (
      !result ||
      typeof result !== "object" ||
      !("results" in result) ||
      !Array.isArray(result.results) ||
      !result.results.some(
        (hit) => hit && hit.sourceId === probeSourceId && hit.url === config.rag!.expectedSourceUrl,
      )
    )
      throw new Error("Product retriever did not return indexed source");
    productRetrievalVerified = true;
  }
  if (context.verifyOnly && context.receipt!.ragDocuments !== ragDocuments)
    throw new Error("RAG receipt cardinality changed");
  return {
    complete: true,
    ragDocuments,
    productRetrievalVerified,
    canonicalPromotions: 0,
    trainingEnabled: false,
  };
}
