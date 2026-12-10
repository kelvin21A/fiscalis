import { isValidCnpj, normalizeCnpj } from "./cnpj";

export type CertificateStatus = "active" | "expiring" | "expired";

export interface CertificateMetadata {
  certificateFingerprint: string;
  validFrom: string;
  validTo: string;
  issuerCommonName: string;
  subjectCommonName: string;
  status: CertificateStatus;
  daysRemaining: number;
  chainCertificateCount: number;
}

export const CERTIFICATE_EXPIRING_WITHIN_DAYS = 30;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

export function assertCertificateOwnership(
  certificateCnpj: string,
  establishmentCnpj: string,
): void {
  if (!isValidCnpj(certificateCnpj)) {
    throw new Error("Não foi possível identificar um CNPJ válido no titular do certificado.");
  }
  if (!isValidCnpj(establishmentCnpj)) {
    throw new Error("O CNPJ do estabelecimento selecionado é inválido.");
  }
  if (normalizeCnpj(certificateCnpj) !== normalizeCnpj(establishmentCnpj)) {
    throw new Error("O CNPJ do certificado é diferente do CNPJ do estabelecimento selecionado.");
  }
}

export function daysUntilExpiration(validTo: Date | string, now: Date = new Date()): number {
  const expirationTime = typeof validTo === "string" ? Date.parse(validTo) : validTo.getTime();
  if (!Number.isFinite(expirationTime))
    throw new Error("A data de validade do certificado é inválida.");
  return Math.max(0, Math.ceil((expirationTime - now.getTime()) / DAY_IN_MILLISECONDS));
}

export function getCertificateStatus(
  validTo: Date | string,
  now: Date = new Date(),
): CertificateStatus {
  const expirationTime = typeof validTo === "string" ? Date.parse(validTo) : validTo.getTime();
  if (!Number.isFinite(expirationTime))
    throw new Error("A data de validade do certificado é inválida.");
  if (expirationTime <= now.getTime()) return "expired";
  const remainingDays = Math.ceil((expirationTime - now.getTime()) / DAY_IN_MILLISECONDS);
  return remainingDays <= CERTIFICATE_EXPIRING_WITHIN_DAYS ? "expiring" : "active";
}
