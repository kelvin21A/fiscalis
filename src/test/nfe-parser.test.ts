import { describe, expect, it } from "vitest";
import { computeAccessKeyDv } from "@/features/workspace/document-schemas";
import { parseNfeXml } from "@/features/workspace/nfe-parser";

const issuerCnpj = "11222333000181";
const keyBase = `352612${issuerCnpj}55001000000023112345678`;
const accessKey = `${keyBase}${computeAccessKeyDv(keyBase)}`;

function xmlWithRecipient(recipientCnpj = "98765432000198") {
  return `<?xml version="1.0" encoding="UTF-8"?>
<NFe xmlns="http://www.portalfiscal.inf.br/nfe">
  <infNFe Id="NFe${accessKey}" versao="4.00">
    <ide>
      <natOp>Venda &amp; transferência</natOp><mod>55</mod><serie>1</serie><nNF>23</nNF>
      <dhEmi>2026-12-01T10:00:00-03:00</dhEmi><tpNF>1</tpNF>
    </ide>
    <emit><CNPJ>${issuerCnpj}</CNPJ><xNome>Emissor</xNome></emit>
    <dest><CNPJ>${recipientCnpj}</CNPJ><xNome>Destinatário</xNome></dest>
    <det nItem="1">
      <prod>
        <cProd>ABC-1</cProd><xProd>Produto &amp; item</xProd><NCM>12345678</NCM>
        <CFOP>5102</CFOP><uCom>UN</uCom><qCom>2.0000</qCom><vProd>100.00</vProd>
      </prod>
      <imposto>
        <ICMS><ICMS00><orig>0</orig><CST>00</CST><vBC>100.00</vBC><pICMS>18.0000</pICMS><vICMS>18.00</vICMS></ICMS00></ICMS>
        <PIS><PISAliq><CST>01</CST><vBC>100.00</vBC><pPIS>1.6500</pPIS><vPIS>1.65</vPIS></PISAliq></PIS>
        <COFINS><COFINSAliq><CST>01</CST><vBC>100.00</vBC><pCOFINS>7.6000</pCOFINS><vCOFINS>7.60</vCOFINS></COFINSAliq></COFINS>
      </imposto>
    </det>
    <total><ICMSTot>
      <vBC>100.00</vBC><vICMS>18.00</vICMS><vBCST>0.00</vBCST><vST>0.00</vST>
      <vProd>100.00</vProd><vFrete>0.00</vFrete><vSeg>0.00</vSeg><vDesc>0.00</vDesc>
      <vIPI>0.00</vIPI><vPIS>1.65</vPIS><vCOFINS>7.60</vCOFINS><vOutro>0.00</vOutro><vNF>100.00</vNF>
    </ICMSTot></total>
  </infNFe>
</NFe>`;
}

describe("NF-e/NFC-e XML parser", () => {
  it("extracts document, parties, item taxes, totals, and cent-based consistency", () => {
    const parsed = parseNfeXml(xmlWithRecipient(), issuerCnpj);

    expect(parsed).toMatchObject({
      documentType: "nfe",
      model: "55",
      accessKey,
      documentNumber: "23",
      series: "1",
      natureOfOperation: "Venda & transferência",
      issuer: { document: issuerCnpj, name: "Emissor" },
      recipient: { document: "98765432000198", name: "Destinatário" },
      totals: { productsCents: 10_000, icmsCents: 1_800, pisCents: 165, cofinsCents: 760 },
      consistency: {
        productsMatch: true,
        icmsMatch: true,
        pisMatch: true,
        cofinsMatch: true,
      },
    });
    expect(parsed.items[0]).toMatchObject({
      productCode: "ABC-1",
      description: "Produto & item",
      ncm: "12345678",
      cfop: "5102",
      icms: { cstOrCsosn: "00", origin: "0", baseCents: 10_000, amountCents: 1_800 },
      pis: { cstOrCsosn: "01", amountCents: 165 },
      cofins: { cstOrCsosn: "01", amountCents: 760 },
    });
  });

  it("accepts a matching establishment as recipient as well as issuer", () => {
    expect(() => parseNfeXml(xmlWithRecipient(issuerCnpj), issuerCnpj)).not.toThrow();
    expect(() => parseNfeXml(xmlWithRecipient(), "12345678000195")).toThrow(
      /não pertence ao estabelecimento/,
    );
  });

  it("supports NFC-e model 65 and extracts CSOSN when present", () => {
    const nfceBase = `${keyBase.slice(0, 20)}65${keyBase.slice(22)}`;
    const nfceKey = `${nfceBase}${computeAccessKeyDv(nfceBase)}`;
    const xml = xmlWithRecipient()
      .replaceAll(accessKey, nfceKey)
      .replace("<mod>55</mod>", "<mod>65</mod>")
      .replace("<CST>00</CST>", "<CSOSN>102</CSOSN>");

    expect(parseNfeXml(xml).documentType).toBe("nfce");
    expect(parseNfeXml(xml).items[0]?.icms.cstOrCsosn).toBe("102");
  });

  it("rejects DTD and external-entity declarations before parsing", () => {
    const malicious = `<!DOCTYPE NFe [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>${xmlWithRecipient()}`;
    expect(() => parseNfeXml(malicious)).toThrow(/DOCTYPE e declaração de entidades/);
  });

  it("rejects mismatched access keys and malformed XML entities", () => {
    expect(() =>
      parseNfeXml(xmlWithRecipient().replace(accessKey, `${accessKey.slice(0, -1)}0`)),
    ).toThrow(/chave de acesso inválida/);
    expect(() =>
      parseNfeXml(xmlWithRecipient().replace("Venda &amp; transferência", "Venda &unknown;")),
    ).toThrow(/entidade não permitida/);
  });
});
