import type { ParsedFiscalDocument, ParsedFiscalItem } from "./document-schemas";

export type NcmRegimeCandidate = "monofasico_pis_cofins" | "icms_st";
export type NcmReviewStatus = "review_required" | "not_assessed";

export interface NcmReferenceEntry {
  prefix: string;
  description: string;
  keywords: readonly string[];
  possibleRegimes: readonly NcmRegimeCandidate[];
  legalSources: readonly { label: string; url: string }[];
}

export interface NcmTaxProfile {
  ncm: string;
  validNcmFormat: boolean;
  description: string | null;
  monophaseStatus: NcmReviewStatus;
  icmsStStatus: "state_and_product_validation_required";
  cest: null;
  averageRates: null;
  referenceStatus: "triage_only";
  csosnGuidance: readonly {
    code: "102" | "500";
    condition: string;
  }[];
  legalSources: NcmReferenceEntry["legalSources"];
}

const icmsStSource = {
  label: "Convênio ICMS 142/2018",
  url: "https://www.confaz.fazenda.gov.br/legislacao/convenios/2018/CV142_18",
} as const;
const autoPartsSources = [
  {
    label: "Lei nº 10.485/2002",
    url: "https://www.planalto.gov.br/ccivil_03/leis/2002/l10485.htm",
  },
  icmsStSource,
] as const;
const beverageSources = [
  {
    label: "Lei nº 13.097/2015",
    url: "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13097.htm",
  },
  icmsStSource,
] as const;
const pharmaAndCosmeticsSources = [
  {
    label: "Lei nº 10.147/2000",
    url: "https://www.planalto.gov.br/ccivil_03/leis/l10147.htm",
  },
  icmsStSource,
] as const;

const referenceEntries: readonly NcmReferenceEntry[] = [
  {
    prefix: "8708",
    description: "Partes e acessórios para veículos automóveis",
    keywords: ["autopeças", "automóvel", "veículo", "peças"],
    possibleRegimes: ["monofasico_pis_cofins", "icms_st"],
    legalSources: autoPartsSources,
  },
  {
    prefix: "2202",
    description: "Bebidas não alcoólicas",
    keywords: ["bebidas frias", "refrigerante", "água", "bebida"],
    possibleRegimes: ["monofasico_pis_cofins", "icms_st"],
    legalSources: beverageSources,
  },
  {
    prefix: "2203",
    description: "Cervejas de malte",
    keywords: ["bebidas frias", "cerveja", "bebida"],
    possibleRegimes: ["monofasico_pis_cofins", "icms_st"],
    legalSources: beverageSources,
  },
  {
    prefix: "3004",
    description: "Medicamentos apresentados em doses ou para venda a retalho",
    keywords: ["medicamentos", "medicamento", "farmácia", "farmaceutico"],
    possibleRegimes: ["monofasico_pis_cofins", "icms_st"],
    legalSources: pharmaAndCosmeticsSources,
  },
  {
    prefix: "3303",
    description: "Perfumes e águas-de-colônia",
    keywords: ["cosméticos", "perfumaria", "perfume"],
    possibleRegimes: ["monofasico_pis_cofins", "icms_st"],
    legalSources: pharmaAndCosmeticsSources,
  },
  {
    prefix: "3304",
    description: "Produtos de beleza ou de maquiagem e cuidados da pele",
    keywords: ["cosméticos", "maquiagem", "beleza", "pele"],
    possibleRegimes: ["monofasico_pis_cofins", "icms_st"],
    legalSources: pharmaAndCosmeticsSources,
  },
  {
    prefix: "3305",
    description: "Preparações capilares",
    keywords: ["cosméticos", "cabelo", "capilar", "xampu"],
    possibleRegimes: ["monofasico_pis_cofins", "icms_st"],
    legalSources: pharmaAndCosmeticsSources,
  },
  {
    prefix: "3306",
    description: "Preparações para higiene bucal ou dentária",
    keywords: ["cosméticos", "higiene bucal", "dentifrício"],
    possibleRegimes: ["monofasico_pis_cofins", "icms_st"],
    legalSources: pharmaAndCosmeticsSources,
  },
  {
    prefix: "3307",
    description: "Preparações para barbear, desodorantes e produtos de toucador",
    keywords: ["cosméticos", "desodorante", "toucador", "barbear"],
    possibleRegimes: ["monofasico_pis_cofins", "icms_st"],
    legalSources: pharmaAndCosmeticsSources,
  },
  {
    prefix: "2710",
    description: "Óleos de petróleo ou de minerais betuminosos",
    keywords: ["combustíveis", "combustível", "petróleo", "óleo mineral"],
    possibleRegimes: ["monofasico_pis_cofins", "icms_st"],
    legalSources: [icmsStSource],
  },
];

const csosnGuidance: NcmTaxProfile["csosnGuidance"] = [
  {
    code: "500",
    condition:
      "Avaliar somente quando houver ICMS cobrado anteriormente por substituição tributária e a operação se enquadrar na regra aplicável.",
  },
  {
    code: "102",
    condition:
      "Avaliar apenas para operação própria do Simples Nacional sem permissão de crédito e sem enquadramento em tratamento específico.",
  },
];

function normalizeSearchTerm(term: string): string {
  return term
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function matchingEntries(term: string): NcmReferenceEntry[] {
  const normalized = normalizeSearchTerm(term);
  if (!normalized) return [];

  const numeric = normalized.replace(/[.\s]/g, "");
  if (/^\d+$/.test(numeric)) {
    return referenceEntries.filter(
      (entry) => entry.prefix.startsWith(numeric) || numeric.startsWith(entry.prefix),
    );
  }

  return referenceEntries.filter((entry) =>
    [entry.description, ...entry.keywords].some((candidate) =>
      normalizeSearchTerm(candidate).includes(normalized),
    ),
  );
}

export function searchNcm(term: string): NcmReferenceEntry[] {
  return matchingEntries(term);
}

export function getTaxProfileForNcm(input: string): NcmTaxProfile {
  const ncm = input.replace(/[.\s]/g, "");
  const validNcmFormat = /^\d{8}$/.test(ncm);
  const entry = validNcmFormat
    ? referenceEntries.find((candidate) => ncm.startsWith(candidate.prefix))
    : undefined;

  return {
    ncm,
    validNcmFormat,
    description: entry?.description ?? null,
    monophaseStatus: entry ? "review_required" : "not_assessed",
    icmsStStatus: "state_and_product_validation_required",
    cest: null,
    averageRates: null,
    referenceStatus: "triage_only",
    csosnGuidance,
    legalSources: entry?.legalSources ?? [],
  };
}

export interface NcmDocumentDiagnosticItem {
  itemNumber: number;
  ncm: string | null;
  revenueCents: number;
  monophaseCstIndicated: boolean;
  icmsStIndicated: boolean;
  ncmProfile: NcmTaxProfile;
}

export interface NcmDocumentDiagnostic {
  isOutgoingRevenue: boolean;
  invoiceTotalCents: number;
  itemRevenueCents: number;
  monophaseCstIndicatedRevenueCents: number;
  icmsStIndicatedRevenueCents: number;
  estimatedDasSavingsCents: null;
  items: NcmDocumentDiagnosticItem[];
}

function itemRevenueCents(item: ParsedFiscalItem): number {
  return Math.max(0, item.grossValueCents - item.discountCents);
}

function indicatesMonophaseCst(item: ParsedFiscalItem): boolean {
  return item.pis.cstOrCsosn === "04" && item.cofins.cstOrCsosn === "04";
}

function indicatesIcmsSt(item: ParsedFiscalItem): boolean {
  return (
    item.icmsSt.amountCents > 0 || item.icms.cstOrCsosn === "60" || item.icms.cstOrCsosn === "500"
  );
}

function sumSafe(values: readonly number[]): number {
  const result = values.reduce((total, value) => total + BigInt(value), 0n);
  if (result > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("O diagnóstico fiscal excede o limite numérico suportado.");
  }
  return Number(result);
}

export function diagnoseNcmSegregation(document: ParsedFiscalDocument): NcmDocumentDiagnostic {
  const isOutgoingRevenue = document.operationType === "1";
  const items = document.items.map((item) => ({
    itemNumber: item.itemNumber,
    ncm: item.ncm,
    revenueCents: itemRevenueCents(item),
    monophaseCstIndicated: indicatesMonophaseCst(item),
    icmsStIndicated: indicatesIcmsSt(item),
    ncmProfile: getTaxProfileForNcm(item.ncm ?? ""),
  }));
  const revenueItems = isOutgoingRevenue ? items : [];

  return {
    isOutgoingRevenue,
    invoiceTotalCents: document.totals.invoiceTotalCents,
    itemRevenueCents: sumSafe(revenueItems.map((item) => item.revenueCents)),
    monophaseCstIndicatedRevenueCents: sumSafe(
      revenueItems.filter((item) => item.monophaseCstIndicated).map((item) => item.revenueCents),
    ),
    icmsStIndicatedRevenueCents: sumSafe(
      revenueItems.filter((item) => item.icmsStIndicated).map((item) => item.revenueCents),
    ),
    estimatedDasSavingsCents: null,
    items,
  };
}
