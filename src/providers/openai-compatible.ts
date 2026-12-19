import OpenAI from "openai";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { EnvHttpProxyAgent, fetch as undiciFetch } from "undici";
import type { AgentResponse, ResponseStreamLike } from "../agent/model-protocol.js";
import { ownResponseStream, settleGoTerminalUsage } from "./response-stream.js";
import { CleanupDeadline } from '../util/cleanup-deadline.js';
import { ModelStreamCleanupError } from '../agent/response-errors.js';
import {
  defaultModelRequestSettings,
  providerKind,
  resolveProviderCapabilities,
  type ModelRequestSettings,
  type ProviderCapabilities,
  type ResponsesProfile,
} from "./capabilities.js";

export type ProviderName = "deepseek" | "openai" | "opencode-go";

export interface ProviderDefinition {
  name: ProviderName;
  displayName: string;
  baseURL: string;
}

const PROVIDERS: Record<ProviderName, ProviderDefinition> = {
  deepseek: {
    name: "deepseek",
    displayName: "DeepSeek",
    baseURL: "https://api.deepseek.com",
  },
  openai: {
    name: "openai",
    displayName: "OpenAI",
    baseURL: "https://api.openai.com/v1",
  },
  "opencode-go": {
    name: "opencode-go",
    displayName: "OpenCode Go",
    baseURL: "https://opencode.ai/inference/go/openai/v1",
  },
};

const packageJson = createRequire(import.meta.url)("../../package.json") as { version: string };

/** Exact service routes only: unrelated compatible endpoints keep their own identity. */
export function openCodeGoModelsUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.host !== "opencode.ai" || url.username || url.password || url.search || url.hash) return undefined;
    const route = url.pathname.replace(/\/+$/u, "");
    if (route === "/inference/go/openai/v1" || route === "/inference/go/v1") return "https://opencode.ai/inference/go/v1/models";
    if (route === "/zen/go/v1") return "https://opencode.ai/zen/go/v1/models";
  } catch { /* Unrecognized URLs do not receive service-specific metadata. */ }
  return undefined;
}

/** The documented image input routes used by the workbench. Compatible mirrors do not inherit them. */
export function supportsResponsesImages(baseUrl: string, modelName: string): boolean {
  if (openCodeGoModelsUrl(baseUrl)) return modelName === "deepseek-v4.1-flash";
  return providerKind(baseUrl) === "deepseek" && modelName === "deepseek-flash";
}

/** File inputs use the same Responses multimodal routes as the supported image models. */
export function supportsResponsesFiles(baseUrl: string, modelName: string): boolean {
  return supportsResponsesImages(baseUrl, modelName);
}

export interface ModelListClient {
  baseURL?: string;
  get?<T>(url: string, options?: { signal?: AbortSignal }): Promise<T>;
  models: {
    list(options?: { signal?: AbortSignal }): Promise<{ data: Array<{ id: string }> }>;
  };
}

export function parseProvider(value: string): ProviderName {
  const normalized = value.trim().toLowerCase();
  if (normalized === "deepseek" || normalized === "openai" || normalized === "opencode-go") {
    return normalized;
  }
  throw new Error(`Unsupported provider: ${value}. Use deepseek, openai, or opencode-go.`);
}

export function getProviderDefinition(
  provider: ProviderName,
): ProviderDefinition {
  return PROVIDERS[provider];
}

const clientDisposals = new WeakMap<OpenAI, () => Promise<void>>();
const failedCleanupDeadlines = new WeakMap<OpenAI, CleanupDeadline>();

/** Close this client's transport after its requests and response bodies finish. */
export function disposeProviderClient(client: OpenAI): Promise<void> {
  return clientDisposals.get(client)?.() ?? Promise.resolve();
}

export function createProviderClient(
  baseURL: string,
  apiKey: string,
): OpenAI {
  const defaultHeaders = openCodeGoModelsUrl(baseURL) ? { "User-Agent": `Everpeace/${packageJson.version}` } : undefined;
  const httpProxy = process.env.http_proxy ?? process.env.HTTP_PROXY;
  const httpsProxy = process.env.https_proxy ?? process.env.HTTPS_PROXY;
  const noProxy = process.env.no_proxy ?? process.env.NO_PROXY ?? "";
  if ((!httpProxy && !httpsProxy) || noProxy.trim() === "*") {
    return new OpenAI({ apiKey, baseURL, defaultHeaders });
  }
  let dispatcher: EnvHttpProxyAgent;
  try {
    dispatcher = new EnvHttpProxyAgent({ httpProxy: httpProxy ?? "", httpsProxy: httpsProxy ?? httpProxy ?? "", noProxy, proxyTunnel: true });
  } catch {
    // Proxy URLs can contain credentials. Never echo the URL or parser error.
    throw new Error("Invalid model HTTP proxy configuration");
  }
  const client = new OpenAI({
    apiKey, baseURL, defaultHeaders,
    // The SDK calls fetch with URL strings. Undici extends DOM Request/Response
    // types, but its fetch must share the dispatcher's protocol implementation.
    fetch: undiciFetch as unknown as typeof globalThis.fetch,
    fetchOptions: { dispatcher },
  });
  let disposal: Promise<void> | undefined;
  // Owners have already joined model requests. Force-close idle sockets and
  // unfinished proxy CONNECT handshakes, which graceful close can wait on.
  clientDisposals.set(client, () => disposal ??= (failedCleanupDeadlines.get(client) ?? new CleanupDeadline()).wait(dispatcher.destroy(), 'provider_transport_destroy').catch(error => { throw new ModelStreamCleanupError(error); }));
  return client;
}

export interface ProviderRuntime {
  sdk: OpenAI;
  capabilities: ProviderCapabilities;
  settings: ModelRequestSettings;
  dispose?(): Promise<void>;
  responses: {
    create(params: Record<string, unknown>, options?: Record<string, unknown>): Promise<AgentResponse>;
    stream(params: Record<string, unknown>, options?: Record<string, unknown>): Promise<ResponseStreamLike>;
    compact?(params: Record<string, unknown>, options?: Record<string, unknown>): Promise<{ output: Array<Record<string, unknown>>; usage?: unknown }>;
  };
}

export function sanitizeProviderRequest(
  capabilities: ProviderCapabilities,
  params: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...params };
  if (!capabilities.encryptedReasoning) delete next.include;
  if (!capabilities.reasoningEffort) delete next.reasoning;
  if (!capabilities.promptCacheOptions) {
    delete next.prompt_cache_key;
    delete next.prompt_cache_retention;
  }
  if (capabilities.provider !== "openai" || capabilities.responsesProfile === "deepseek" || capabilities.responsesProfile === "generic") {
    delete next.store;
    delete next.parallel_tool_calls;
  }
  if (capabilities.maxOutputTokens !== null && typeof next.max_output_tokens === "number") {
    next.max_output_tokens = Math.min(next.max_output_tokens, capabilities.maxOutputTokens);
  }
  return next;
}

/** One entry point for main and auxiliary model requests. */
export function createProviderRuntime(
  baseURL: string,
  apiKey: string,
  settings?: Partial<ModelRequestSettings>,
  modelName?: string,
  profile: ResponsesProfile = "auto",
  context: { sessionId?: () => string | undefined } = {},
): ProviderRuntime {
  const capabilities = resolveProviderCapabilities(baseURL, modelName, profile);
  const sdk = createProviderClient(baseURL, apiKey);
  const goSessionFallback = openCodeGoModelsUrl(baseURL) ? randomUUID() : undefined;
  const requestOptions = (options?: Record<string, unknown>): Record<string, unknown> | undefined => {
    if (!goSessionFallback) return options;
    const headers = new Headers(options?.headers as HeadersInit | undefined);
    headers.set("x-opencode-session", context.sessionId?.()?.trim() || goSessionFallback);
    return { ...options, headers };
  };
  const assertAvailable = () => { if (failedCleanupDeadlines.has(sdk)) throw new ModelStreamCleanupError('Provider resource ownership is unresolved'); };
  const responses: ProviderRuntime["responses"] = {
    create(params, options) {
      assertAvailable();
      return sdk.responses.create(sanitizeProviderRequest(capabilities, params) as never, requestOptions(options) as never) as unknown as Promise<AgentResponse>;
    },
    async stream(params, options) {
      assertAvailable();
      const controller = new AbortController();
      const signal = options?.signal instanceof AbortSignal
        ? AbortSignal.any([options.signal, controller.signal])
        : controller.signal;
      const response = await sdk.responses.create(
        { ...sanitizeProviderRequest(capabilities, params), stream: true } as never,
        { ...requestOptions(options), signal } as never,
      ).asResponse();
      const owned = ownResponseStream(response, controller, signal, sdk, deadline => { failedCleanupDeadlines.set(sdk, deadline); });
      return goSessionFallback ? { ...owned, [Symbol.asyncIterator]: () => settleGoTerminalUsage(owned) } : owned;
    },
  };
  if (capabilities.compaction === "native") {
    responses.compact = (params, options) => { assertAvailable(); return sdk.responses.compact(params as never, options as never) as unknown as Promise<{ output: Array<Record<string, unknown>>; usage?: unknown }>; };
  }
  return {
    sdk,
    capabilities,
    settings: defaultModelRequestSettings(capabilities, settings),
    dispose: () => disposeProviderClient(sdk),
    responses,
  };
}

export function isOfficialOpenAiBaseUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" &&
      url.hostname.toLowerCase() === "api.openai.com" &&
      url.pathname.replace(/\/+$/u, "") === "/v1" &&
      !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
}

export function createSessionPromptCacheKey(sessionId: string): string {
  const normalized = sessionId.trim();
  if (!normalized) throw new Error("Prompt cache session ID cannot be empty");
  return `everpeace:v2:session:${normalized}`;
}

export function supportsPromptCacheOptions(model: string): boolean {
  const normalized = model.trim().toLowerCase();
  if (/^gpt-6(?:[.-]|$)/u.test(normalized)) return true;
  const match = normalized.match(/^gpt-5\.(\d+)(?:[.-]|$)/u);
  return match !== null && Number(match[1]) >= 6;
}

export async function listOfficialModelIds(
  client: ModelListClient,
  signal?: AbortSignal,
): Promise<string[]> {
  const modelsUrl = client.baseURL ? openCodeGoModelsUrl(client.baseURL) : undefined;
  const options = signal === undefined ? undefined : { signal };
  const page = modelsUrl && client.get
    ? await client.get<{ data: Array<{ id: string }> }>(modelsUrl, options)
    : await client.models.list(options);
  return page.data
    .map((model) => model.id)
    .filter((id) => typeof id === "string" && id.length > 0);
}

export function normalizeBaseUrl(value: string): string {
  const trimmed = value.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error("base_url must be a valid absolute URL");
  }

  if (url.username || url.password || url.search || url.hash) {
    throw new Error("base_url cannot contain credentials, a query, or a fragment");
  }

  const localHosts = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
  const isAllowedHttp = url.protocol === "http:" && localHosts.has(url.hostname);
  if (url.protocol !== "https:" && !isAllowedHttp) {
    throw new Error("base_url must use HTTPS unless it points to localhost");
  }

  return trimmed.replace(/\/+$/, "");
}
