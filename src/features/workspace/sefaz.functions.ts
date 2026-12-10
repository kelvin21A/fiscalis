import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  authorizerLabel,
  evaluateContingencyRisk,
  FEDERATIVE_UNITS,
  getStateRouting,
  parseOfficialAvailabilityHtml,
  unknownServiceAvailability,
  type FederativeUnit,
  type HealthStatus,
  type OfficialAvailabilityFeed,
  type AuthorizerCode,
  type SefazServiceCheck,
  type ServiceAvailabilityMap,
} from "./sefaz-monitor";

const OFFICIAL_MONITOR_URL =
  "https://www.nfe.fazenda.gov.br/portal/disponibilidade.aspx?versao=4.00";
const OFFICIAL_MONITOR_ORIGIN = "https://www.nfe.fazenda.gov.br";
const CACHE_TTL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 8_000;

const statusRequestSchema = z.object({
  uf: z.string().trim().toUpperCase().pipe(z.enum(FEDERATIVE_UNITS)),
  documentType: z.enum(["nfe", "nfce"]).optional(),
});
const nationalStatusRequestSchema = z.object({
  forceRefresh: z.boolean().optional(),
});

export interface SefazStatusResponse {
  uf: FederativeUnit;
  documentType: "nfe" | "nfce";
  authorizer: string;
  authorizerCode: string;
  contingencyAuthorizer: "SVC-AN" | "SVC-RS";
  contingencyStatus: HealthStatus | null;
  services: ServiceAvailabilityMap;
  cStat: null;
  recommendation: ReturnType<typeof evaluateContingencyRisk>;
  sourceAvailable: boolean;
  sourceError: string | null;
  sourceUrl: string;
  officialLastVerification: string | null;
  latencyMs: number | null;
  checkedAt: string;
  cached: boolean;
}

interface CachedFeed {
  expiresAt: number;
  feed: OfficialAvailabilityFeed | null;
  sourceError: string | null;
  latencyMs: number | null;
  checkedAt: string;
}

export interface NationalSefazStateStatus {
  uf: FederativeUnit;
  authorizerCode: AuthorizerCode;
  authorizerLabel: string;
  authorizerKind: "Próprio" | "SVRS" | "SVAN";
  services: ServiceAvailabilityMap;
  contingencyAuthorizer: "SVC-AN" | "SVC-RS";
  latencyMs: number | null;
}

export interface NationalSefazStatusResponse {
  sourceAvailable: boolean;
  sourceError: string | null;
  sourceUrl: string;
  officialLastVerification: string | null;
  checkedAt: string;
  latencyMs: number | null;
  cached: boolean;
  states: NationalSefazStateStatus[];
  contingencies: {
    code: "SVC-AN" | "SVC-RS";
    status: HealthStatus | null;
    services: ServiceAvailabilityMap;
  }[];
}

const feedCache = new Map<string, CachedFeed>();
const inFlightFeeds = new Map<string, Promise<CachedFeed>>();

async function fetchOfficialMonitorHtml(): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const headers = {
      Accept: "text/html",
      "User-Agent": "Fiscalis-SEFAZ-Availability-Monitor/1.0",
    };
    const first = await fetch(OFFICIAL_MONITOR_URL, {
      headers,
      redirect: "manual",
      signal: controller.signal,
    });

    let response = first;
    if (first.status === 302) {
      const location = first.headers.get("location");
      const cookie = /(?:^|,\s*)(AspxAutoDetectCookieSupport=[^;,\s]+)/i.exec(
        first.headers.get("set-cookie") ?? "",
      )?.[1];
      if (!location || !cookie) {
        throw new Error("O portal oficial exige um redirecionamento de sessão não reconhecido.");
      }

      const redirectedUrl = new URL(location, OFFICIAL_MONITOR_ORIGIN);
      if (
        redirectedUrl.origin !== OFFICIAL_MONITOR_ORIGIN ||
        redirectedUrl.pathname !== "/portal/disponibilidade.aspx"
      ) {
        throw new Error("O portal oficial redirecionou para um endereço inesperado.");
      }
      response = await fetch(redirectedUrl, {
        headers: { ...headers, Cookie: cookie },
        redirect: "manual",
        signal: controller.signal,
      });
    }

    if (!response.ok) {
      throw new Error(`O portal oficial respondeu com HTTP ${response.status}.`);
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("text/html")) {
      throw new Error("O portal oficial retornou um formato inesperado.");
    }
    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

async function loadCachedFeed(
  forceRefresh = false,
): Promise<{ value: CachedFeed; cached: boolean }> {
  const key = "official-nfe-availability-v4";
  const now = Date.now();
  for (const [cacheKey, entry] of feedCache) {
    if (entry.expiresAt <= now) feedCache.delete(cacheKey);
  }

  const cached = feedCache.get(key);
  if (!forceRefresh && cached && cached.expiresAt > now) return { value: cached, cached: true };

  const inFlight = inFlightFeeds.get(key);
  if (inFlight) return { value: await inFlight, cached: true };

  const request = (async () => {
    const startedAt = Date.now();
    try {
      const html = await fetchOfficialMonitorHtml();
      const feed = parseOfficialAvailabilityHtml(html);
      const value: CachedFeed = {
        expiresAt: Date.now() + CACHE_TTL_MS,
        feed,
        sourceError: null,
        latencyMs: Date.now() - startedAt,
        checkedAt: new Date().toISOString(),
      };
      feedCache.set(key, value);
      return value;
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "Falha não identificada ao consultar o monitor.";
      const value: CachedFeed = {
        expiresAt: Date.now() + CACHE_TTL_MS,
        feed: null,
        sourceError: `Não foi possível verificar a disponibilidade oficial: ${detail}`,
        latencyMs: Date.now() - startedAt,
        checkedAt: new Date().toISOString(),
      };
      feedCache.set(key, value);
      return value;
    }
  })();
  inFlightFeeds.set(key, request);
  try {
    return { value: await request, cached: false };
  } finally {
    inFlightFeeds.delete(key);
  }
}

function getUnavailableRecommendation(
  uf: FederativeUnit,
): ReturnType<typeof evaluateContingencyRisk> {
  return evaluateContingencyRisk(uf, {
    sourceAvailable: false,
    services: unknownServiceAvailability(),
    contingencyAuthorizationStatus: null,
  });
}

function responseWithoutOfficialData(
  uf: FederativeUnit,
  documentType: "nfe" | "nfce",
  sourceError: string,
  cachedFeed?: CachedFeed,
  cached = false,
): SefazStatusResponse {
  const stateRouting = getStateRouting(uf);
  return {
    uf,
    documentType,
    authorizer: authorizerLabel(stateRouting.defaultAuthorizer),
    authorizerCode: stateRouting.defaultAuthorizer,
    contingencyAuthorizer: stateRouting.contingencyAuthorizer,
    contingencyStatus: null,
    services: unknownServiceAvailability(),
    cStat: null,
    recommendation: getUnavailableRecommendation(uf),
    sourceAvailable: false,
    sourceError,
    sourceUrl: OFFICIAL_MONITOR_URL,
    officialLastVerification: null,
    latencyMs: cachedFeed?.latencyMs ?? null,
    checkedAt: cachedFeed?.checkedAt ?? new Date().toISOString(),
    cached,
  };
}

export const getSefazStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(statusRequestSchema)
  .handler(async ({ data }) => {
    const uf = data.uf;
    const documentType = data.documentType ?? "nfe";

    if (documentType === "nfce") {
      return responseWithoutOfficialData(
        uf,
        documentType,
        "O monitor oficial consultado não discrimina a disponibilidade dos serviços de NFC-e.",
      );
    }

    try {
      const { value, cached } = await loadCachedFeed();
      if (!value.feed || value.sourceError) {
        return responseWithoutOfficialData(
          uf,
          documentType,
          value.sourceError ?? "O monitor oficial não retornou dados.",
          value,
          cached,
        );
      }

      const stateRouting = getStateRouting(uf);
      const sourceAuthorizer = value.feed.authorizers.get(stateRouting.defaultAuthorizer);
      const contingencyAuthorizer = value.feed.authorizers.get(stateRouting.contingencyAuthorizer);
      if (!sourceAuthorizer || !contingencyAuthorizer) {
        throw new Error("O monitor oficial não retornou o autorizador da UF ou sua SVC.");
      }

      const serviceCheck: SefazServiceCheck = {
        sourceAvailable: true,
        services: sourceAuthorizer.services,
        contingencyAuthorizationStatus: contingencyAuthorizer.services.autorizacao.status,
      };

      return {
        uf,
        documentType,
        authorizer: authorizerLabel(stateRouting.defaultAuthorizer),
        authorizerCode: stateRouting.defaultAuthorizer,
        contingencyAuthorizer: stateRouting.contingencyAuthorizer,
        contingencyStatus: serviceCheck.contingencyAuthorizationStatus,
        services: serviceCheck.services,
        cStat: null,
        recommendation: evaluateContingencyRisk(uf, serviceCheck),
        sourceAvailable: true,
        sourceError: null,
        sourceUrl: OFFICIAL_MONITOR_URL,
        officialLastVerification: value.feed.lastVerification,
        latencyMs: value.latencyMs,
        checkedAt: value.checkedAt,
        cached,
      };
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "Falha não identificada ao consultar o monitor.";
      return responseWithoutOfficialData(
        uf,
        documentType,
        `Não foi possível verificar a disponibilidade oficial: ${detail}`,
      );
    }
  });

export const getNationalSefazStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(nationalStatusRequestSchema)
  .handler(async ({ data }) => {
    const { value, cached } = await loadCachedFeed(data.forceRefresh ?? false);
    const sourceAvailable = value.feed !== null && value.sourceError === null;
    const feed = value.feed;
    const states: NationalSefazStateStatus[] = FEDERATIVE_UNITS.map((uf) => {
      const routing = getStateRouting(uf);
      const authorizer = feed?.authorizers.get(routing.defaultAuthorizer);
      return {
        uf,
        authorizerCode: routing.defaultAuthorizer,
        authorizerLabel: authorizerLabel(routing.defaultAuthorizer),
        authorizerKind:
          routing.defaultAuthorizer === "SVRS" || routing.defaultAuthorizer === "SVAN"
            ? routing.defaultAuthorizer
            : "Próprio",
        services: authorizer?.services ?? unknownServiceAvailability(),
        contingencyAuthorizer: routing.contingencyAuthorizer,
        latencyMs: value.latencyMs,
      };
    });
    const contingencies = (["SVC-AN", "SVC-RS"] as const).map((code) => {
      const services = feed?.authorizers.get(code)?.services ?? unknownServiceAvailability();
      return { code, status: services.autorizacao.status, services };
    });

    return {
      sourceAvailable,
      sourceError: value.sourceError,
      sourceUrl: OFFICIAL_MONITOR_URL,
      officialLastVerification: feed?.lastVerification ?? null,
      checkedAt: value.checkedAt,
      latencyMs: value.latencyMs,
      cached,
      states,
      contingencies,
    } satisfies NationalSefazStatusResponse;
  });
