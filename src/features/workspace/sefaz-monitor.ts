export const FEDERATIVE_UNITS = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;

export type FederativeUnit = (typeof FEDERATIVE_UNITS)[number];
export type ServiceKind =
  "autorizacao" | "ret_autorizacao" | "consulta_protocolo" | "status_servico";
export type HealthStatus = "operacional" | "instavel" | "indisponivel";
export type ContingencyAdvice = "NORMAL" | "AGUARDAR_FILA" | "ATIVAR_CONTINGENCIA";
export type AuthorizerCode = FederativeUnit | "SVRS" | "SVAN" | "SVC-AN" | "SVC-RS";

export interface StateRouting {
  defaultAuthorizer: AuthorizerCode;
  contingencyAuthorizer: "SVC-AN" | "SVC-RS";
}

const ownAuthorizers = ["AM", "BA", "GO", "MG", "MS", "MT", "PE", "PR", "RS", "SP"] as const;
const svcAnStates = [
  "AC",
  "AL",
  "AP",
  "CE",
  "DF",
  "ES",
  "MG",
  "PA",
  "PB",
  "PI",
  "RJ",
  "RN",
  "RO",
  "RR",
  "RS",
  "SC",
  "SE",
  "SP",
  "TO",
] as const;
const svcRsStates = ["AM", "BA", "GO", "MA", "MS", "MT", "PE", "PR"] as const;

const routing: Record<FederativeUnit, StateRouting> = {
  AC: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  AL: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  AP: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  AM: { defaultAuthorizer: "AM", contingencyAuthorizer: "SVC-RS" },
  BA: { defaultAuthorizer: "BA", contingencyAuthorizer: "SVC-RS" },
  CE: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  DF: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  ES: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  GO: { defaultAuthorizer: "GO", contingencyAuthorizer: "SVC-RS" },
  MA: { defaultAuthorizer: "SVAN", contingencyAuthorizer: "SVC-RS" },
  MT: { defaultAuthorizer: "MT", contingencyAuthorizer: "SVC-RS" },
  MS: { defaultAuthorizer: "MS", contingencyAuthorizer: "SVC-RS" },
  MG: { defaultAuthorizer: "MG", contingencyAuthorizer: "SVC-AN" },
  PA: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  PB: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  PR: { defaultAuthorizer: "PR", contingencyAuthorizer: "SVC-RS" },
  PE: { defaultAuthorizer: "PE", contingencyAuthorizer: "SVC-RS" },
  PI: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  RJ: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  RN: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  RS: { defaultAuthorizer: "RS", contingencyAuthorizer: "SVC-AN" },
  RO: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  RR: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  SC: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  SP: { defaultAuthorizer: "SP", contingencyAuthorizer: "SVC-AN" },
  SE: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
  TO: { defaultAuthorizer: "SVRS", contingencyAuthorizer: "SVC-AN" },
};

const ownAuthorizerSet: ReadonlySet<string> = new Set(ownAuthorizers);
const svcAnStateSet: ReadonlySet<string> = new Set(svcAnStates);
const svcRsStateSet: ReadonlySet<string> = new Set(svcRsStates);

if (Object.keys(routing).length !== 27) {
  throw new Error("A matriz de autorizadores SEFAZ precisa conter as 27 UFs.");
}
if (
  FEDERATIVE_UNITS.some(
    (uf) =>
      ownAuthorizerSet.has(uf) !== (routing[uf].defaultAuthorizer === uf) ||
      svcAnStateSet.has(uf) !== (routing[uf].contingencyAuthorizer === "SVC-AN") ||
      svcRsStateSet.has(uf) !== (routing[uf].contingencyAuthorizer === "SVC-RS"),
  )
) {
  throw new Error("A matriz de autorizadores SEFAZ diverge da cobertura oficial configurada.");
}

export function isFederativeUnit(value: string): value is FederativeUnit {
  return FEDERATIVE_UNITS.some((uf) => uf === value);
}

export function getStateRouting(uf: string): StateRouting {
  const normalized = uf.trim().toUpperCase();
  if (!isFederativeUnit(normalized)) {
    throw new Error(`UF inválida para consulta SEFAZ: ${uf}`);
  }
  return routing[normalized];
}

export function authorizerLabel(code: AuthorizerCode): string {
  return ownAuthorizerSet.has(code) ? `SEFAZ-${code}` : code;
}

export interface ServiceAvailability {
  status: HealthStatus | null;
  cStat: number | null;
}

export type ServiceAvailabilityMap = Record<ServiceKind, ServiceAvailability>;

export interface SefazServiceCheck {
  sourceAvailable: boolean;
  services: ServiceAvailabilityMap;
  contingencyAuthorizationStatus: HealthStatus | null;
  latencyMs?: number | null;
}

export interface ContingencyRecommendation {
  advice: ContingencyAdvice;
  message: string;
  contingencyAuthorizer: "SVC-AN" | "SVC-RS";
}

export function unknownServiceAvailability(): ServiceAvailabilityMap {
  return {
    autorizacao: { status: null, cStat: null },
    ret_autorizacao: { status: null, cStat: null },
    consulta_protocolo: { status: null, cStat: null },
    status_servico: { status: null, cStat: null },
  };
}

export function evaluateContingencyRisk(
  uf: string,
  serviceStatus: SefazServiceCheck,
): ContingencyRecommendation {
  const routing = getStateRouting(uf);
  const wait: ContingencyRecommendation = {
    advice: "AGUARDAR_FILA",
    message:
      "Há lentidão, falha de consulta ou indisponibilidade sem confirmação suficiente. Aguarde e consulte novamente; não emita em contingência apenas por latência ou falha do monitor.",
    contingencyAuthorizer: routing.contingencyAuthorizer,
  };

  if (!serviceStatus.sourceAvailable) return wait;

  const authorization = serviceStatus.services.autorizacao.status;
  const returnAuthorization = serviceStatus.services.ret_autorizacao.status;
  const protocolQuery = serviceStatus.services.consulta_protocolo.status;

  if (
    authorization === "operacional" &&
    returnAuthorization === "operacional" &&
    protocolQuery === "operacional"
  ) {
    return {
      advice: "NORMAL",
      message: "Os serviços principais aparecem operacionais no monitor oficial.",
      contingencyAuthorizer: routing.contingencyAuthorizer,
    };
  }

  if (
    authorization !== "indisponivel" ||
    returnAuthorization !== "operacional" ||
    protocolQuery !== "operacional" ||
    serviceStatus.contingencyAuthorizationStatus !== "operacional"
  ) {
    return wait;
  }

  return {
    advice: "ATIVAR_CONTINGENCIA",
    message:
      "O monitor oficial confirma indisponibilidade da autorização de origem e indica a SVC operacional. Antes de emitir, confirme a ativação oficial da SVC para a UF e consulte protocolos/chaves pendentes para evitar duplicidade.",
    contingencyAuthorizer: routing.contingencyAuthorizer,
  };
}

const serviceColumns: Record<ServiceKind, number> = {
  autorizacao: 1,
  ret_autorizacao: 2,
  consulta_protocolo: 4,
  status_servico: 5,
};

const OFFICIAL_TABLE_ID = "ctl00_ContentPlaceHolder1_gdvDisponibilidade2";

function decodeHtml(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_match, decimal: string) => String.fromCodePoint(Number(decimal)))
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function parseIndicator(cell: string): HealthStatus | null {
  const image = /<img\b[^>]*\bsrc=["']([^"']+)["']/i.exec(cell)?.[1]?.toLowerCase();
  if (!image) return null;
  if (image.includes("bola_verde")) return "operacional";
  if (image.includes("bola_amarela")) return "instavel";
  if (image.includes("bola_vermelha")) return "indisponivel";
  return null;
}

export interface OfficialAuthorizerAvailability {
  services: ServiceAvailabilityMap;
}

export interface OfficialAvailabilityFeed {
  authorizers: Map<string, OfficialAuthorizerAvailability>;
  lastVerification: string | null;
}

export function parseOfficialAvailabilityHtml(html: string): OfficialAvailabilityFeed {
  const table = new RegExp(
    `<table\\b[^>]*\\bid=["']${OFFICIAL_TABLE_ID}["'][^>]*>([\\s\\S]*?)<\\/table>`,
    "i",
  ).exec(html)?.[1];
  if (!table) {
    throw new Error("O monitor oficial da NF-e não retornou a tabela de disponibilidade esperada.");
  }

  const authorizers = new Map<string, OfficialAuthorizerAvailability>();
  const rows = table.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? [];
  for (const row of rows) {
    const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((match) => match[1] ?? "");
    if (cells.length < 6) continue;

    const authorizer = decodeHtml(cells[0]?.replace(/<[^>]*>/g, "").trim() ?? "")
      .replace(/\s+/g, "")
      .toUpperCase();
    if (!authorizer) continue;

    const services = unknownServiceAvailability();
    for (const kind of Object.keys(serviceColumns) as ServiceKind[]) {
      const status = parseIndicator(cells[serviceColumns[kind]] ?? "");
      services[kind] = { status, cStat: null };
    }
    authorizers.set(authorizer, { services });
  }

  const headingText = decodeHtml(html.replace(/<[^>]*>/g, " "));
  const lastVerification =
    /(?:Última|Ultima)\s+Verifica(?:ção|cao)\s*:\s*([0-9]{2}\/[0-9]{2}\/[0-9]{4}\s+[0-9]{2}:[0-9]{2}:[0-9]{2})/i.exec(
      headingText,
    )?.[1] ?? null;

  const expectedAuthorizers = [...ownAuthorizers, "SVRS", "SVAN", "SVC-AN", "SVC-RS"];
  if (expectedAuthorizers.some((code) => !authorizers.has(code))) {
    throw new Error("O monitor oficial não retornou todos os autorizadores esperados.");
  }

  return { authorizers, lastVerification };
}
