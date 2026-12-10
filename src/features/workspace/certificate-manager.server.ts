import * as forge from "node-forge";
import { isValidCnpj, normalizeCnpj } from "./cnpj";
import {
  assertCertificateOwnership,
  getCertificateStatus,
  type CertificateMetadata,
} from "./certificate-manager";

const MAX_PFX_BYTES = 5 * 1024 * 1024;
const CNPJ_IDENTITY_OIDS = new Set(["2.16.76.1.3.3", "2.16.76.4.1.3.3"]);
const SUBJECT_ALT_NAME_OID = "2.5.29.17";
const CERT_BAG_OID = "1.2.840.113549.1.12.10.1.3";
const KEY_BAG_OIDS = ["1.2.840.113549.1.12.10.1.1", "1.2.840.113549.1.12.10.1.2"];

interface UnknownRecord {
  [key: string]: unknown;
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function stringsWithCnpj(value: unknown): string[] {
  if (typeof value !== "string") return [];
  const found = new Set<string>();
  const patterns = [
    /[A-Z0-9]{12}\d{2}/gi,
    /[A-Z0-9]{2}\.?[A-Z0-9]{3}\.?[A-Z0-9]{3}\/?[A-Z0-9]{4}-?\d{2}/gi,
  ];
  for (const pattern of patterns) {
    for (const match of value.matchAll(pattern)) {
      const candidate = normalizeCnpj(match[0]);
      if (isValidCnpj(candidate)) found.add(candidate);
    }
  }
  return [...found];
}

function certificateCnpjs(certificate: forge.pki.Certificate): string[] {
  const found = new Set<string>();
  const extensions: unknown[] = certificate.extensions;
  for (const item of extensions) {
    if (!isRecord(item)) continue;
    const oid = item["id"];
    if (typeof oid !== "string") continue;
    if (CNPJ_IDENTITY_OIDS.has(oid)) {
      for (const candidate of stringsWithCnpj(item["value"])) found.add(candidate);
    }
    if (oid === SUBJECT_ALT_NAME_OID && Array.isArray(item["altNames"])) {
      for (const alternativeName of item["altNames"]) {
        if (isRecord(alternativeName)) {
          for (const candidate of stringsWithCnpj(alternativeName["value"])) found.add(candidate);
        }
      }
    }
  }

  for (const attribute of certificate.subject.attributes) {
    if (!CNPJ_IDENTITY_OIDS.has(attribute.type ?? "")) continue;
    for (const candidate of stringsWithCnpj(attribute.value)) found.add(candidate);
  }
  return [...found];
}

function commonName(attributes: forge.pki.CertificateField[]): string {
  const field = attributes.find(
    (attribute) =>
      attribute.shortName === "CN" ||
      attribute.name === "commonName" ||
      attribute.type === "2.5.4.3",
  );
  return typeof field?.value === "string" ? field.value : "";
}

function privateKeyMatches(
  certificate: forge.pki.Certificate,
  keys: forge.pki.rsa.PrivateKey[],
): boolean {
  const publicKey = certificate.publicKey;
  if (!("n" in publicKey) || !("e" in publicKey)) return false;
  return keys.some((key) => key.n.equals(publicKey.n) && key.e.equals(publicKey.e));
}

function fingerprintSha256(certificate: forge.pki.Certificate): string {
  const der = forge.asn1.toDer(forge.pki.certificateToAsn1(certificate)).getBytes();
  const digest = forge.md.sha256.create();
  digest.update(der);
  return digest.digest().toHex().toUpperCase();
}

export function inspectA1Certificate(
  pfxBase64: string,
  password: string,
  establishmentCnpj: string,
  now: Date = new Date(),
): CertificateMetadata {
  if (!isValidCnpj(establishmentCnpj)) {
    throw new Error("O CNPJ do estabelecimento selecionado é inválido.");
  }
  if (!password) throw new Error("Informe a senha do certificado A1.");
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(pfxBase64)) {
    throw new Error("Arquivo PKCS#12 inválido.");
  }

  const binary = forge.util.decode64(pfxBase64);
  if (!binary.length || binary.length > MAX_PFX_BYTES) {
    throw new Error("O arquivo PKCS#12 deve ter até 5 MB.");
  }

  let pkcs12: forge.pkcs12.Pkcs12Pfx;
  try {
    const asn1 = forge.asn1.fromDer(forge.util.createBuffer(binary), true);
    pkcs12 = forge.pkcs12.pkcs12FromAsn1(asn1, true, password);
  } catch {
    throw new Error("Não foi possível abrir o certificado. Confira o arquivo e a senha.");
  }

  const certificateBags = pkcs12.getBags({ bagType: CERT_BAG_OID })[CERT_BAG_OID] ?? [];
  const certificates = certificateBags.flatMap((bag) => (bag.cert ? [bag.cert] : []));
  if (!certificates.length) {
    throw new Error("O arquivo PKCS#12 não contém certificados públicos.");
  }

  const privateKeys = KEY_BAG_OIDS.flatMap((bagType) =>
    (pkcs12.getBags({ bagType })[bagType] ?? []).flatMap((bag) => (bag.key ? [bag.key] : [])),
  );
  if (!privateKeys.length) {
    throw new Error("O arquivo não contém uma chave privada de certificado A1.");
  }

  const targetCnpj = normalizeCnpj(establishmentCnpj);
  const eligibleCertificates = certificates
    .map((certificate) => ({ certificate, cnpjs: certificateCnpjs(certificate) }))
    .filter(({ cnpjs }) => cnpjs.length > 0);
  const matchingCertificate = eligibleCertificates.find(
    ({ certificate, cnpjs }) =>
      cnpjs.includes(targetCnpj) && privateKeyMatches(certificate, privateKeys),
  );
  if (!matchingCertificate) {
    const certificateCnpj = eligibleCertificates[0]?.cnpjs[0];
    if (certificateCnpj) assertCertificateOwnership(certificateCnpj, establishmentCnpj);
    if (eligibleCertificates.length) {
      throw new Error("A chave privada não corresponde ao certificado do estabelecimento.");
    }
    throw new Error(
      "Não foi possível localizar o CNPJ do titular nas extensões ICP-Brasil ou SAN.",
    );
  }

  const { certificate } = matchingCertificate;
  if (certificate.validity.notBefore.getTime() > now.getTime()) {
    throw new Error("O certificado ainda não está dentro do período de validade.");
  }
  const validTo = certificate.validity.notAfter;
  return {
    certificateFingerprint: fingerprintSha256(certificate),
    validFrom: certificate.validity.notBefore.toISOString(),
    validTo: validTo.toISOString(),
    issuerCommonName: commonName(certificate.issuer.attributes),
    subjectCommonName: commonName(certificate.subject.attributes),
    status: getCertificateStatus(validTo, now),
    daysRemaining: Math.max(
      0,
      Math.ceil((validTo.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)),
    ),
    chainCertificateCount: certificates.length,
  };
}
