import type { Json } from "@/integrations/supabase/types";
import type {
  ParsedFiscalDocument,
  ParsedFiscalItem,
  ParsedFiscalTotals,
  ParsedParty,
  ParsedTaxValue,
} from "./document-schemas";

export const FISCAL_PARSER_VERSION = "nfe-parser-v1";

export function decimalFromCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new Error("Valor em centavos excede o limite numérico suportado.");
  }
  const negative = cents < 0;
  const digits = Math.abs(cents).toString().padStart(3, "0");
  const whole = digits.slice(0, -2);
  const fraction = digits.slice(-2);
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

export function decimalToCents(value: number): number {
  if (!Number.isFinite(value)) throw new Error("Valor decimal inválido no documento armazenado.");
  const cents = Math.round(value * 100);
  if (!Number.isSafeInteger(cents)) {
    throw new Error("Valor do documento armazenado excede o limite numérico suportado.");
  }
  return cents;
}

interface BuildPersistenceInput {
  documentId: string;
  tenantId: string;
  organizationId: string;
  establishmentId: string;
  filename: string;
  storagePath: string;
  sha256: string;
  parsed: ParsedFiscalDocument;
}

export function buildDocumentPersistencePayload(input: BuildPersistenceInput): {
  document: Json;
  items: Json;
} {
  const { parsed } = input;
  const totals = parsed.totals;
  const document: Json = {
    id: input.documentId,
    tenant_id: input.tenantId,
    organization_id: input.organizationId,
    establishment_id: input.establishmentId,
    document_type: parsed.documentType,
    access_key: parsed.accessKey,
    document_number: parsed.documentNumber,
    issued_at: parsed.issuedAt,
    original_filename: input.filename,
    storage_path: input.storagePath,
    sha256: input.sha256,
    model: parsed.model,
    series: parsed.series,
    operation_type: parsed.operationType,
    nature_of_operation: parsed.natureOfOperation,
    protocol_number: parsed.protocolNumber,
    issuer_document: parsed.issuer.document,
    issuer_name: parsed.issuer.name,
    recipient_document: parsed.recipient?.document ?? null,
    recipient_name: parsed.recipient?.name ?? null,
    total_products: decimalFromCents(totals.productsCents),
    total_discount: decimalFromCents(totals.discountCents),
    total_freight: decimalFromCents(totals.freightCents),
    total_insurance: decimalFromCents(totals.insuranceCents),
    total_other_expenses: decimalFromCents(totals.otherExpensesCents),
    total_icms_base: decimalFromCents(totals.icmsBaseCents),
    total_icms: decimalFromCents(totals.icmsCents),
    total_icms_st_base: decimalFromCents(totals.icmsStBaseCents),
    total_icms_st: decimalFromCents(totals.icmsStCents),
    total_ipi: decimalFromCents(totals.ipiCents),
    total_pis: decimalFromCents(totals.pisCents),
    total_cofins: decimalFromCents(totals.cofinsCents),
    total_issqn: decimalFromCents(totals.issCents),
    total_invoice: decimalFromCents(totals.invoiceTotalCents),
    consistency: parsed.consistency,
    parser_version: FISCAL_PARSER_VERSION,
  };

  const items: Json = parsed.items.map((item) => ({
    item_number: item.itemNumber,
    product_code: item.productCode,
    description: item.description,
    ncm: item.ncm,
    cest: item.cest,
    cfop: item.cfop,
    unit: item.unit,
    quantity: item.quantity,
    gross_amount: decimalFromCents(item.grossValueCents),
    discount_amount: decimalFromCents(item.discountCents),
    freight_amount: decimalFromCents(item.freightCents),
    insurance_amount: decimalFromCents(item.insuranceCents),
    other_expenses_amount: decimalFromCents(item.otherExpensesCents),
    taxes: [
      persistenceTax("ICMS", item.icms),
      ...(item.icmsSt.baseCents !== 0 || item.icmsSt.amountCents !== 0
        ? [
            {
              tax_code: "ICMS_ST",
              cst_csosn: null,
              origin: null,
              tax_base: decimalFromCents(item.icmsSt.baseCents),
              rate_percent: null,
              tax_amount: decimalFromCents(item.icmsSt.amountCents),
            },
          ]
        : []),
      persistenceTax("IPI", item.ipi),
      persistenceTax("PIS", item.pis),
      persistenceTax("COFINS", item.cofins),
      persistenceTax("ISSQN", item.issqn),
    ],
  }));

  return { document, items };
}

function persistenceTax(taxCode: string, tax: ParsedTaxValue) {
  return {
    tax_code: taxCode,
    cst_csosn: tax.cstOrCsosn,
    origin: tax.origin,
    tax_base: decimalFromCents(tax.baseCents),
    rate_percent: tax.ratePercent,
    tax_amount: decimalFromCents(tax.amountCents),
  };
}

export interface StoredTaxRecord {
  tax_code: string;
  cst_csosn: string | null;
  origin: string | null;
  tax_base: number;
  rate_percent: number;
  tax_amount: number;
}

export interface StoredItemRecord {
  item_number: number;
  product_code: string;
  description: string;
  ncm: string | null;
  cest: string | null;
  cfop: string;
  unit: string | null;
  quantity: number;
  gross_amount: number;
  discount_amount: number;
  freight_amount: number;
  insurance_amount: number;
  other_expenses_amount: number;
  fiscal_document_taxes: StoredTaxRecord[];
}

export interface StoredDocumentRecord {
  id: string;
  tenant_id: string;
  organization_id: string;
  establishment_id: string | null;
  original_filename: string;
  status: string;
  created_at: string;
  parsed_at: string | null;
  parser_version: string | null;
  document_type: string;
  access_key: string | null;
  document_number: string | null;
  issued_at: string | null;
  model: string | null;
  series: string | null;
  operation_type: string | null;
  nature_of_operation: string | null;
  protocol_number: string | null;
  issuer_document: string | null;
  issuer_name: string | null;
  recipient_document: string | null;
  recipient_name: string | null;
  total_products: number | null;
  total_discount: number | null;
  total_freight: number | null;
  total_insurance: number | null;
  total_other_expenses: number | null;
  total_icms_base: number | null;
  total_icms: number | null;
  total_icms_st_base: number | null;
  total_icms_st: number | null;
  total_ipi: number | null;
  total_pis: number | null;
  total_cofins: number | null;
  total_issqn: number | null;
  total_invoice: number | null;
  fiscal_document_items: StoredItemRecord[];
}

export interface FiscalDocumentDetail {
  id: string;
  tenantId: string;
  organizationId: string;
  establishmentId: string | null;
  originalFilename: string;
  status: string;
  createdAt: string;
  parsedAt: string | null;
  parserVersion: string | null;
  parsed: ParsedFiscalDocument | null;
}

function sumCents(values: readonly number[]): number {
  const total = values.reduce((sum, value) => sum + BigInt(value), 0n);
  if (total > BigInt(Number.MAX_SAFE_INTEGER) || total < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new Error("Totais do documento armazenado excedem o limite numérico suportado.");
  }
  return Number(total);
}

function storedParty(document: string | null, name: string | null): ParsedParty | null {
  if (!document) return null;
  const documentKind: ParsedParty["documentKind"] = /^\d{14}$/.test(document)
    ? "cnpj"
    : /^\d{11}$/.test(document)
      ? "cpf"
      : "unknown";
  return {
    document,
    documentKind,
    name: name ?? "",
    stateCode: null,
    municipalityCode: null,
  };
}

function restoreTax(
  taxes: readonly StoredTaxRecord[],
  taxCode: string,
): ParsedTaxValue {
  const row = taxes.find((tax) => tax.tax_code === taxCode);
  return {
    cstOrCsosn: row?.cst_csosn ?? null,
    origin: row?.origin ?? null,
    baseCents: decimalToCents(row?.tax_base ?? 0),
    ratePercent: row ? String(row.rate_percent) : null,
    amountCents: decimalToCents(row?.tax_amount ?? 0),
  };
}

function restoreItem(item: StoredItemRecord): ParsedFiscalItem {
  const taxes = item.fiscal_document_taxes;
  const icmsSt = taxes.find((tax) => tax.tax_code === "ICMS_ST");
  return {
    itemNumber: item.item_number,
    productCode: item.product_code,
    description: item.description,
    ncm: item.ncm,
    cest: item.cest,
    cfop: item.cfop,
    unit: item.unit ?? "",
    quantity: String(item.quantity),
    grossValueCents: decimalToCents(item.gross_amount),
    discountCents: decimalToCents(item.discount_amount),
    freightCents: decimalToCents(item.freight_amount),
    insuranceCents: decimalToCents(item.insurance_amount),
    otherExpensesCents: decimalToCents(item.other_expenses_amount),
    icms: restoreTax(taxes, "ICMS"),
    icmsSt: {
      baseCents: decimalToCents(icmsSt?.tax_base ?? 0),
      amountCents: decimalToCents(icmsSt?.tax_amount ?? 0),
    },
    ipi: restoreTax(taxes, "IPI"),
    pis: restoreTax(taxes, "PIS"),
    cofins: restoreTax(taxes, "COFINS"),
    issqn: restoreTax(taxes, "ISSQN"),
  };
}

function restoreTotals(document: StoredDocumentRecord, items: ParsedFiscalItem[]): ParsedFiscalTotals {
  return {
    productsCents: decimalToCents(document.total_products ?? 0),
    discountCents: decimalToCents(document.total_discount ?? 0),
    freightCents: decimalToCents(document.total_freight ?? 0),
    insuranceCents: decimalToCents(document.total_insurance ?? 0),
    otherExpensesCents: decimalToCents(document.total_other_expenses ?? 0),
    icmsBaseCents: decimalToCents(document.total_icms_base ?? 0),
    icmsCents: decimalToCents(document.total_icms ?? 0),
    icmsStBaseCents: decimalToCents(document.total_icms_st_base ?? 0),
    icmsStCents: decimalToCents(document.total_icms_st ?? 0),
    ipiCents: decimalToCents(document.total_ipi ?? 0),
    pisCents: decimalToCents(document.total_pis ?? 0),
    cofinsCents: decimalToCents(document.total_cofins ?? 0),
    issBaseCents: sumCents(items.map((item) => item.issqn.baseCents)),
    issCents: decimalToCents(document.total_issqn ?? 0),
    invoiceTotalCents: decimalToCents(document.total_invoice ?? 0),
  };
}

function restoreParsedDocument(document: StoredDocumentRecord): ParsedFiscalDocument | null {
  const issuer = storedParty(document.issuer_document, document.issuer_name);
  if (
    !document.access_key ||
    !document.document_number ||
    !document.issued_at ||
    !document.series ||
    !issuer ||
    (document.document_type !== "nfe" && document.document_type !== "nfce") ||
    (document.model !== "55" && document.model !== "65") ||
    (document.operation_type !== null &&
      document.operation_type !== "0" &&
      document.operation_type !== "1")
  ) {
    return null;
  }

  const items = [...document.fiscal_document_items]
    .sort((left, right) => left.item_number - right.item_number)
    .map(restoreItem);
  const totals = restoreTotals(document, items);
  const itemsGrossSumCents = sumCents(items.map((item) => item.grossValueCents));
  const icmsItemsSumCents = sumCents(items.map((item) => item.icms.amountCents));
  const pisItemsSumCents = sumCents(items.map((item) => item.pis.amountCents));
  const cofinsItemsSumCents = sumCents(items.map((item) => item.cofins.amountCents));

  return {
    documentType: document.document_type,
    model: document.model,
    accessKey: document.access_key,
    documentNumber: document.document_number,
    series: document.series,
    operationType: document.operation_type,
    issuedAt: document.issued_at,
    natureOfOperation: document.nature_of_operation,
    protocolNumber: document.protocol_number,
    issuer,
    recipient: storedParty(document.recipient_document, document.recipient_name),
    totals,
    items,
    consistency: {
      itemsGrossSumCents,
      declaredProductsCents: totals.productsCents,
      productsMatch: itemsGrossSumCents === totals.productsCents,
      icmsItemsSumCents,
      declaredIcmsCents: totals.icmsCents,
      icmsMatch: icmsItemsSumCents === totals.icmsCents,
      pisItemsSumCents,
      declaredPisCents: totals.pisCents,
      pisMatch: pisItemsSumCents === totals.pisCents,
      cofinsItemsSumCents,
      declaredCofinsCents: totals.cofinsCents,
      cofinsMatch: cofinsItemsSumCents === totals.cofinsCents,
    },
  };
}

export function toFiscalDocumentDetail(document: StoredDocumentRecord): FiscalDocumentDetail {
  return {
    id: document.id,
    tenantId: document.tenant_id,
    organizationId: document.organization_id,
    establishmentId: document.establishment_id,
    originalFilename: document.original_filename,
    status: document.status,
    createdAt: document.created_at,
    parsedAt: document.parsed_at,
    parserVersion: document.parser_version,
    parsed: restoreParsedDocument(document),
  };
}
