import { z } from 'zod';
import { scopeSchema } from './fiscal-schemas';

export const MAX_FISCAL_XML_BYTES = 2 * 1024 * 1024;

export const fiscalDocumentTypes = ['nfe', 'nfce', 'cte', 'nfse', 'other'] as const;
export type FiscalDocumentType = (typeof fiscalDocumentTypes)[number];

export const fiscalDocumentStatuses = ['uploaded', 'queued', 'processing', 'completed', 'failed'] as const;
export type FiscalDocumentStatus = (typeof fiscalDocumentStatuses)[number];

export const documentTypeLabels: Record<FiscalDocumentType, string> = {
  nfe: 'NF-e (Mod. 55)',
  nfce: 'NFC-e (Mod. 65)',
  cte: 'CT-e',
  nfse: 'NFS-e',
  other: 'Outro',
};

export const documentStatusLabels: Record<FiscalDocumentStatus, string> = {
  uploaded: 'Armazenado',
  queued: 'Na fila',
  processing: 'Processando',
  completed: 'Concluído',
  failed: 'Falhou',
};

const validUfCodes = new Set([
  '11', '12', '13', '14', '15', '16', '17',
  '21', '22', '23', '24', '25', '26', '27', '28', '29',
  '31', '32', '33', '35',
  '41', '42', '43',
  '50', '51', '52', '53',
]);

export function normalizeAccessKey(value: string): string {
  return value.trim().replace(/^NFe/i, '').replace(/[\s.-]/g, '');
}

export interface AccessKeyParts {
  key: string;
  cUf: string;
  aamm: string;
  cnpj: string;
  model: string;
  series: string;
  number: string;
  tpEmis: string;
  cNf: string;
  dv: string;
}

export function computeAccessKeyDv(base43: string): string {
  if (!/^\d{43}$/.test(base43)) {
    throw new Error('Base da chave de acesso deve conter exatamente 43 dígitos.');
  }
  let weight = 2;
  let sum = 0;
  for (let i = base43.length - 1; i >= 0; i--) {
    sum += (base43.charCodeAt(i) - 48) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const remainder = sum % 11;
  return String(remainder < 2 ? 0 : 11 - remainder);
}

export function parseAccessKey(value: string): AccessKeyParts | null {
  const key = normalizeAccessKey(value);
  if (!/^\d{44}$/.test(key)) return null;

  const cUf = key.slice(0, 2);
  const aamm = key.slice(2, 6);
  const month = Number(aamm.slice(2, 4));
  const cnpj = key.slice(6, 20);
  const model = key.slice(20, 22);
  const series = key.slice(22, 25);
  const number = key.slice(25, 34);
  const tpEmis = key.slice(34, 35);
  const cNf = key.slice(35, 43);
  const dv = key.slice(43, 44);

  if (!validUfCodes.has(cUf) || month < 1 || month > 12) return null;
  if (computeAccessKeyDv(key.slice(0, 43)) !== dv) return null;

  return { key, cUf, aamm, cnpj, model, series, number, tpEmis, cNf, dv };
}

export function isValidAccessKey(value: string): boolean {
  return parseAccessKey(value) !== null;
}

export const accessKeySchema = z
  .string()
  .transform(normalizeAccessKey)
  .refine(isValidAccessKey, 'Chave de acesso de 44 dígitos inválida.');

export const uploadFiscalXmlSchema = scopeSchema.extend({
  establishmentId: z.string().uuid(),
  filename: z
    .string()
    .trim()
    .min(1, 'Informe o nome do arquivo.')
    .max(255)
    .refine((name) => name.toLowerCase().endsWith('.xml'), 'Envie um arquivo com extensão .xml.'),
  xmlContent: z
    .string()
    .min(1, 'O arquivo XML está vazio.')
    .refine(
      (content) => new TextEncoder().encode(content).byteLength <= MAX_FISCAL_XML_BYTES,
      'O arquivo XML excede o limite de 2 MB.',
    ),
});

export const documentFilterSchema = z.object({
  tenantId: z.string().uuid(),
  establishmentId: z.string().uuid().optional(),
  documentType: z.enum(fiscalDocumentTypes).optional(),
  status: z.enum(fiscalDocumentStatuses).optional(),
  search: z.string().trim().max(120).optional(),
});

export const inspectDocumentSchema = z.object({
  tenantId: z.string().uuid(),
  documentId: z.string().uuid(),
});

export interface ParsedParty {
  document: string;
  documentKind: 'cnpj' | 'cpf' | 'id_estrangeiro' | 'unknown';
  name: string;
  stateCode: string | null;
  municipalityCode: string | null;
}

export interface ParsedTaxValue {
  cstOrCsosn: string | null;
  origin: string | null;
  baseCents: number;
  ratePercent: string | null;
  amountCents: number;
}

export interface ParsedFiscalItem {
  itemNumber: number;
  productCode: string;
  description: string;
  ncm: string | null;
  cest: string | null;
  cfop: string;
  unit: string;
  quantity: string;
  grossValueCents: number;
  discountCents: number;
  freightCents: number;
  insuranceCents: number;
  otherExpensesCents: number;
  icms: ParsedTaxValue;
  icmsSt: { baseCents: number; amountCents: number };
  ipi: ParsedTaxValue;
  pis: ParsedTaxValue;
  cofins: ParsedTaxValue;
  issqn: ParsedTaxValue;
}

export interface ParsedFiscalTotals {
  productsCents: number;
  discountCents: number;
  freightCents: number;
  insuranceCents: number;
  otherExpensesCents: number;
  icmsBaseCents: number;
  icmsCents: number;
  icmsStBaseCents: number;
  icmsStCents: number;
  ipiCents: number;
  pisCents: number;
  cofinsCents: number;
  issBaseCents: number;
  issCents: number;
  invoiceTotalCents: number;
}

export interface ParsedFiscalDocument {
  documentType: 'nfe' | 'nfce';
  model: '55' | '65';
  accessKey: string;
  documentNumber: string;
  series: string;
  operationType: '0' | '1' | null;
  issuedAt: string;
  natureOfOperation: string | null;
  protocolNumber: string | null;
  issuer: ParsedParty;
  recipient: ParsedParty | null;
  totals: ParsedFiscalTotals;
  items: ParsedFiscalItem[];
  consistency: {
    itemsGrossSumCents: number;
    declaredProductsCents: number;
    productsMatch: boolean;
    icmsItemsSumCents: number;
    declaredIcmsCents: number;
    icmsMatch: boolean;
    pisItemsSumCents: number;
    declaredPisCents: number;
    pisMatch: boolean;
    cofinsItemsSumCents: number;
    declaredCofinsCents: number;
    cofinsMatch: boolean;
  };
}
