import { describe, expect, it } from "vitest";
import {
  assertCertificateOwnership,
  daysUntilExpiration,
  getCertificateStatus,
} from "@/features/workspace/certificate-manager";

const establishmentCnpj = "11.222.333/0001-81";
const now = new Date("2026-12-10T12:00:00.000Z");

describe("A1 certificate metadata", () => {
  it("accepts only the certificate owner matching the establishment CNPJ", () => {
    expect(() => assertCertificateOwnership("11222333000181", establishmentCnpj)).not.toThrow();
    expect(() => assertCertificateOwnership("98765432000198", establishmentCnpj)).toThrow(
      /diferente do CNPJ do estabelecimento/,
    );
    expect(() => assertCertificateOwnership("invalid", establishmentCnpj)).toThrow(
      /CNPJ válido no titular/,
    );
  });

  it("calculates remaining days and applies the 30-day expiring threshold", () => {
    expect(daysUntilExpiration("2026-12-20T12:00:00.000Z", now)).toBe(10);
    expect(getCertificateStatus("2026-12-20T12:00:00.000Z", now)).toBe("expiring");
    expect(getCertificateStatus("2027-02-01T12:00:00.000Z", now)).toBe("active");
    expect(getCertificateStatus("2026-12-10T12:00:00.000Z", now)).toBe("expired");
  });
});
