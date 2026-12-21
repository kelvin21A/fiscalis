import { describe, expect, it } from "vitest";
import {
  diagnoseNcmSegregation,
  getTaxProfileForNcm,
  searchNcm,
} from "@/features/workspace/ncm-engine";
import type {
  ParsedFiscalDocument,
  ParsedFiscalItem,
  ParsedTaxValue,
} from "@/features/workspace/document-schemas";

const tax = (cstOrCsosn: string | null = null): ParsedTaxValue => ({
  cstOrCsosn,
  origin: null,
  baseCents: 0,
  ratePercent: null,
  amountCents: 0,
});

function item(itemNumber: number, values: Partial<ParsedFiscalItem> = {}): ParsedFiscalItem {
  return {
    itemNumber,
    productCode: `P-${itemNumber}`,
    description: `Produto ${itemNumber}`,
    ncm: "30049099",
    cest: null,
    cfop: "5102",
    unit: "UN",
    quantity: "1",
    grossValueCents: 10_000,
    discountCents: 0,
    freightCents: 0,
    insuranceCents: 0,
    otherExpensesCents: 0,
    icms: tax(),
    icmsSt: { baseCents: 0, amountCents: 0 },
    ipi: tax(),
    pis: tax(),
    cofins: tax(),
    issqn: tax(),
    ...values,
  };
}

function document(
  operationType: ParsedFiscalDocument["operationType"],
  items: ParsedFiscalItem[],
): ParsedFiscalDocument {
  return {
    documentType: "nfe",
    model: "55",
    accessKey: "35261200000000000000550010000000011000000000",
    documentNumber: "1",
    series: "1",
    operationType,
    issuedAt: "2026-12-10T12:00:00.000Z",
    natureOfOperation: "Venda",
    protocolNumber: null,
    issuer: {
      document: "11222333000181",
      documentKind: "cnpj",
      name: "Emissor",
      stateCode: "SP",
      municipalityCode: "3550308",
    },
    recipient: null,
    totals: {
      productsCents: 20_000,
      discountCents: 0,
      freightCents: 0,
      insuranceCents: 0,
      otherExpensesCents: 0,
      icmsBaseCents: 0,
      icmsCents: 0,
      icmsStBaseCents: 0,
      icmsStCents: 0,
      ipiCents: 0,
      pisCents: 0,
      cofinsCents: 0,
      issBaseCents: 0,
      issCents: 0,
      invoiceTotalCents: 20_000,
    },
    items,
    consistency: {
      itemsGrossSumCents: 20_000,
      declaredProductsCents: 20_000,
      productsMatch: true,
      icmsItemsSumCents: 0,
      declaredIcmsCents: 0,
      icmsMatch: true,
      pisItemsSumCents: 0,
      declaredPisCents: 0,
      pisMatch: true,
      cofinsItemsSumCents: 0,
      declaredCofinsCents: 0,
      cofinsMatch: true,
    },
  };
}

describe("NCM tax triage engine", () => {
  it("searches numeric NCM headings and product descriptions", () => {
    expect(searchNcm("8708").map((entry) => entry.description)).toContain(
      "Partes e acessórios para veículos automóveis",
    );
    expect(searchNcm("medicamentos").map((entry) => entry.prefix)).toContain("3004");
    expect(searchNcm("cosmeticos").map((entry) => entry.prefix)).toContain("3304");
    expect(searchNcm("9999")).toEqual([]);
  });

  it("does not promote a candidate family into a confirmed tax classification", () => {
    const profile = getTaxProfileForNcm("30049099");

    expect(profile).toMatchObject({
      validNcmFormat: true,
      monophaseStatus: "review_required",
      icmsStStatus: "state_and_product_validation_required",
      cest: null,
      averageRates: null,
      referenceStatus: "triage_only",
    });
    expect(profile.csosnGuidance.map(({ code }) => code)).toEqual(["500", "102"]);
  });

  it("returns unassessed status for invalid or unlisted NCMs", () => {
    expect(getTaxProfileForNcm("12.34").validNcmFormat).toBe(false);
    expect(getTaxProfileForNcm("12345678").monophaseStatus).toBe("not_assessed");
  });

  it("reports XML tax-code evidence for outgoing revenue without inventing DAS savings", () => {
    const result = diagnoseNcmSegregation(
      document("1", [
        item(1, {
          grossValueCents: 10_000,
          discountCents: 1_000,
          pis: tax("04"),
          cofins: tax("04"),
        }),
        item(2, {
          grossValueCents: 10_000,
          icms: tax("500"),
          icmsSt: { baseCents: 8_000, amountCents: 1_440 },
        }),
      ]),
    );

    expect(result).toMatchObject({
      isOutgoingRevenue: true,
      invoiceTotalCents: 20_000,
      itemRevenueCents: 19_000,
      monophaseCstIndicatedRevenueCents: 9_000,
      icmsStIndicatedRevenueCents: 10_000,
      estimatedDasSavingsCents: null,
    });
  });

  it("does not flag incoming documents as DAS revenue", () => {
    const result = diagnoseNcmSegregation(
      document("0", [
        item(1, {
          pis: tax("04"),
          cofins: tax("04"),
          icms: tax("500"),
        }),
      ]),
    );

    expect(result.isOutgoingRevenue).toBe(false);
    expect(result.itemRevenueCents).toBe(0);
    expect(result.monophaseCstIndicatedRevenueCents).toBe(0);
    expect(result.icmsStIndicatedRevenueCents).toBe(0);
  });

  it("does not infer CST 04 segregation when PIS and COFINS declare CST 07", () => {
    const result = diagnoseNcmSegregation(
      document("1", [
        item(1, {
          pis: tax("07"),
          cofins: tax("07"),
        }),
      ]),
    );

    expect(result.monophaseCstIndicatedRevenueCents).toBe(0);
    expect(result.items[0]?.monophaseCstIndicated).toBe(false);
  });
});
