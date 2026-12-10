import { isValidCnpj, normalizeCnpj } from "./cnpj";
import {
  MAX_FISCAL_XML_BYTES,
  parseAccessKey,
  type ParsedFiscalDocument,
  type ParsedFiscalItem,
  type ParsedParty,
  type ParsedTaxValue,
} from "./document-schemas";

interface XmlElement {
  name: string;
  localName: string;
  attributes: Map<string, string>;
  children: XmlElement[];
  text: string;
}

const MAX_XML_DEPTH = 64;
const MAX_XML_ELEMENTS = 100_000;
const ZERO_TAX: ParsedTaxValue = {
  cstOrCsosn: null,
  origin: null,
  baseCents: 0,
  ratePercent: null,
  amountCents: 0,
};

function xmlError(message: string): never {
  throw new Error(`XML fiscal inválido: ${message}`);
}

function isXmlCodePoint(codePoint: number): boolean {
  return (
    codePoint === 0x9 ||
    codePoint === 0xa ||
    codePoint === 0xd ||
    (codePoint >= 0x20 && codePoint <= 0xd7ff) ||
    (codePoint >= 0xe000 && codePoint <= 0xfffd) ||
    (codePoint >= 0x10000 && codePoint <= 0x10ffff)
  );
}

function decodeXmlEntities(value: string): string {
  if (/&(?!amp;|lt;|gt;|apos;|quot;|#(?:[0-9]+|x[0-9a-f]+);)/.test(value)) {
    xmlError("referência de entidade não permitida ou incompleta.");
  }
  return value.replace(/&([^;]*);/g, (_entity, reference: string) => {
    switch (reference) {
      case "amp":
        return "&";
      case "lt":
        return "<";
      case "gt":
        return ">";
      case "apos":
        return "'";
      case "quot":
        return '"';
    }

    const decimal = /^#([0-9]+)$/.exec(reference);
    const hexadecimal = /^#x([0-9a-f]+)$/i.exec(reference);
    const digits = decimal?.[1] ?? hexadecimal?.[1];
    if (digits === undefined) xmlError("referência de entidade não permitida.");

    const codePoint = Number.parseInt(digits, hexadecimal ? 16 : 10);
    if (!Number.isSafeInteger(codePoint) || !isXmlCodePoint(codePoint)) {
      xmlError("referência a caractere XML inválido.");
    }
    return String.fromCodePoint(codePoint);
  });
}

function localName(qualifiedName: string): string {
  const separator = qualifiedName.lastIndexOf(":");
  return separator === -1 ? qualifiedName : qualifiedName.slice(separator + 1);
}

function parseXmlName(value: string, position: { index: number }): string {
  const remaining = value.slice(position.index);
  const match = /^[A-Za-z_:][A-Za-z0-9_.:-]*/.exec(remaining);
  if (!match) xmlError("nome de elemento ou atributo inválido.");
  position.index += match[0].length;
  return match[0];
}

function parseStartTag(contents: string): { element: XmlElement; selfClosing: boolean } {
  const position = { index: 0 };
  while (/\s/.test(contents[position.index] ?? "")) position.index++;
  const name = parseXmlName(contents, position);
  if (name.includes(":")) xmlError("elementos com prefixos XML não são suportados.");
  const attributes = new Map<string, string>();
  const trimmed = contents.trimEnd();
  const selfClosing = contents.endsWith("/");
  if (trimmed.endsWith("/") && !selfClosing) xmlError("marcador de elemento vazio inválido.");
  const attributeEnd = selfClosing ? contents.lastIndexOf("/") : contents.length;

  while (position.index < attributeEnd) {
    while (/\s/.test(contents[position.index] ?? "")) position.index++;
    if (position.index >= attributeEnd) break;

    const attributeName = parseXmlName(contents, position);
    while (/\s/.test(contents[position.index] ?? "")) position.index++;
    if (contents[position.index] !== "=") xmlError("atributo sem valor.");
    position.index++;
    while (/\s/.test(contents[position.index] ?? "")) position.index++;

    const quote = contents[position.index];
    if (quote !== '"' && quote !== "'") xmlError("valor de atributo sem aspas.");
    position.index++;
    const valueStart = position.index;
    while (position.index < contents.length && contents[position.index] !== quote) {
      if (contents[position.index] === "<") xmlError('caractere "<" inválido em atributo.');
      position.index++;
    }
    if (contents[position.index] !== quote) xmlError("valor de atributo não terminado.");
    const attributeValue = decodeXmlEntities(contents.slice(valueStart, position.index));
    position.index++;

    if (attributes.has(attributeName)) xmlError(`atributo duplicado "${attributeName}".`);
    attributes.set(attributeName, attributeValue);
  }

  if (selfClosing) {
    if (attributeEnd < name.length) xmlError("marcador de elemento vazio inválido.");
  }

  return {
    element: { name, localName: localName(name), attributes, children: [], text: "" },
    selfClosing,
  };
}

function findTagEnd(xml: string, start: number): number {
  let quote: '"' | "'" | null = null;
  for (let index = start; index < xml.length; index++) {
    const character = xml[index];
    if (quote) {
      if (character === quote) quote = null;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === ">") {
      return index;
    }
  }
  return -1;
}

function parseXml(xml: string): XmlElement {
  if (xml.length === 0) xmlError("arquivo vazio.");
  if (new TextEncoder().encode(xml).byteLength > MAX_FISCAL_XML_BYTES) {
    xmlError("arquivo excede o limite de 2 MB.");
  }
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) {
    xmlError("DOCTYPE e declaração de entidades não são permitidos.");
  }
  for (let offset = 0; offset < xml.length;) {
    const codePoint = xml.codePointAt(offset);
    if (codePoint === undefined || !isXmlCodePoint(codePoint)) {
      xmlError("o arquivo contém caractere XML inválido.");
    }
    offset += codePoint > 0xffff ? 2 : 1;
  }

  const stack: XmlElement[] = [];
  let root: XmlElement | null = null;
  let elementCount = 0;
  let index = xml.charCodeAt(0) === 0xfeff ? 1 : 0;
  let xmlDeclarationSeen = false;

  while (index < xml.length) {
    if (xml[index] !== "<") {
      const nextTag = xml.indexOf("<", index);
      const end = nextTag === -1 ? xml.length : nextTag;
      const text = decodeXmlEntities(xml.slice(index, end));
      if (stack.length) stack[stack.length - 1]!.text += text;
      else if (text.trim()) xmlError("texto fora do elemento raiz.");
      index = end;
      continue;
    }

    if (xml.startsWith("<!--", index)) {
      const end = xml.indexOf("-->", index + 4);
      if (end === -1 || xml.slice(index + 4, end).includes("--")) {
        xmlError("comentário XML inválido ou não terminado.");
      }
      index = end + 3;
      continue;
    }

    if (xml.startsWith("<![CDATA[", index)) {
      if (!stack.length) xmlError("CDATA fora do elemento raiz.");
      const end = xml.indexOf("]]>", index + 9);
      if (end === -1) xmlError("seção CDATA não terminada.");
      stack[stack.length - 1]!.text += xml.slice(index + 9, end);
      index = end + 3;
      continue;
    }

    if (xml.startsWith("<?xml", index)) {
      const end = xml.indexOf("?>", index + 5);
      if (end === -1 || root || xmlDeclarationSeen || stack.length) {
        xmlError("declaração XML em posição inválida.");
      }
      const declaration = xml.slice(index + 5, end);
      if (!/^\s+version\s*=\s*(['"])1\.[01]\1(?:\s+[\s\S]*)?\s*$/.test(declaration)) {
        xmlError("declaração XML inválida.");
      }
      xmlDeclarationSeen = true;
      index = end + 2;
      continue;
    }

    if (xml.startsWith("<?", index)) xmlError("instruções de processamento não são permitidas.");
    if (xml.startsWith("<!", index)) xmlError("declaração XML não permitida.");

    const end = findTagEnd(xml, index + 1);
    if (end === -1) xmlError("tag não terminada.");
    const contents = xml.slice(index + 1, end);

    if (contents.startsWith("/")) {
      const closingName = contents.slice(1).trim();
      if (!/^[A-Za-z_:][A-Za-z0-9_.:-]*$/.test(closingName)) {
        xmlError("tag de fechamento inválida.");
      }
      const current = stack.pop();
      if (!current || current.name !== closingName) xmlError("tags não correspondentes.");
    } else {
      const { element, selfClosing } = parseStartTag(contents);
      if (
        element.attributes.has("xmlns") &&
        element.attributes.get("xmlns") !== "http://www.portalfiscal.inf.br/nfe"
      ) {
        xmlError("namespace fiscal não suportado.");
      }
      elementCount++;
      if (elementCount > MAX_XML_ELEMENTS) xmlError("documento contém elementos demais.");
      if (stack.length >= MAX_XML_DEPTH) xmlError("profundidade máxima do XML excedida.");

      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(element);
      else if (root) xmlError("mais de um elemento raiz.");
      else root = element;

      if (!selfClosing) stack.push(element);
    }
    index = end + 1;
  }

  if (stack.length) xmlError("elemento não terminado.");
  if (!root) xmlError("elemento raiz ausente.");
  return root;
}

function elements(parent: XmlElement | null | undefined, name: string): XmlElement[] {
  return parent?.children.filter((child) => child.localName === name) ?? [];
}

function element(parent: XmlElement | null | undefined, name: string): XmlElement | null {
  const matches = elements(parent, name);
  if (matches.length > 1) xmlError(`elemento "${name}" duplicado.`);
  return matches[0] ?? null;
}

function requiredElement(parent: XmlElement | null | undefined, name: string): XmlElement {
  const result = element(parent, name);
  if (!result) xmlError(`elemento "${name}" ausente.`);
  return result;
}

function value(parent: XmlElement | null | undefined, name: string): string | null {
  const child = element(parent, name);
  if (!child) return null;
  if (child.children.length) xmlError(`elemento "${name}" não pode conter elementos filhos.`);
  return child.text.trim();
}

function requiredValue(parent: XmlElement | null | undefined, name: string): string {
  const result = value(parent, name);
  if (result === null || result === "") xmlError(`valor "${name}" ausente.`);
  return result;
}

function decimalCents(raw: string | null, label: string): number {
  if (raw === null || raw === "") return 0;
  if (!/^\d{1,13}(?:\.\d{1,4})?$/.test(raw)) xmlError(`valor monetário "${label}" inválido.`);
  const [whole = "0", fraction = ""] = raw.split(".");
  const padded = fraction.padEnd(3, "0");
  const cents =
    BigInt(whole) * 100n + BigInt(padded.slice(0, 2)) + ((padded[2] ?? "0") >= "5" ? 1n : 0n);
  if (cents > BigInt(Number.MAX_SAFE_INTEGER))
    xmlError(`valor monetário "${label}" excede o limite suportado.`);
  return Number(cents);
}

function decimalQuantity(raw: string, label: string): string {
  if (!/^\d{1,13}(?:\.\d{1,10})?$/.test(raw)) xmlError(`quantidade "${label}" inválida.`);
  return raw;
}

function optionalCode(parent: XmlElement | null | undefined, name: string): string | null {
  const result = value(parent, name);
  return result === "" ? null : result;
}

function parseTaxValue(
  taxParent: XmlElement | null,
  options: {
    baseNames: string[];
    rateNames: string[];
    amountNames: string[];
  },
): ParsedTaxValue {
  if (!taxParent) return { ...ZERO_TAX };

  const detail = taxParent;
  let baseCents = 0;
  let ratePercent: string | null = null;
  let amountCents = 0;

  for (const name of options.baseNames) {
    const raw = value(detail, name);
    if (raw !== null) {
      baseCents = decimalCents(raw, name);
      break;
    }
  }
  for (const name of options.rateNames) {
    const raw = value(detail, name);
    if (raw !== null) {
      if (!/^\d{1,3}(?:\.\d{1,4})?$/.test(raw)) xmlError(`alíquota "${name}" inválida.`);
      ratePercent = raw;
      break;
    }
  }
  for (const name of options.amountNames) {
    const raw = value(detail, name);
    if (raw !== null) {
      amountCents = decimalCents(raw, name);
      break;
    }
  }

  return {
    cstOrCsosn: optionalCode(detail, "CST") ?? optionalCode(detail, "CSOSN"),
    origin: optionalCode(detail, "orig"),
    baseCents,
    ratePercent,
    amountCents,
  };
}

function parseIcms(itemTax: XmlElement | null): {
  icms: ParsedTaxValue;
  icmsSt: { baseCents: number; amountCents: number };
} {
  const group = element(itemTax, "ICMS");
  const variants = group?.children ?? [];
  if (variants.length > 1) xmlError("grupo ICMS contém variantes duplicadas.");
  const detail = variants[0] ?? null;

  const icms = parseTaxValue(detail, {
    baseNames: ["vBC"],
    rateNames: ["pICMS"],
    amountNames: ["vICMS"],
  });
  const icmsSt = {
    baseCents: decimalCents(value(detail, "vBCST") ?? value(detail, "vBCSTRet"), "vBCST"),
    amountCents: decimalCents(value(detail, "vICMSST") ?? value(detail, "vICMSSTRet"), "vICMSST"),
  };
  return { icms, icmsSt };
}

function parseIpi(itemTax: XmlElement | null): ParsedTaxValue {
  const group = element(itemTax, "IPI");
  const detail = group ? (element(group, "IPITrib") ?? element(group, "IPINT") ?? group) : null;
  return parseTaxValue(detail, {
    baseNames: ["vBC"],
    rateNames: ["pIPI"],
    amountNames: ["vIPI"],
  });
}

function parseContribution(
  itemTax: XmlElement | null,
  groupName: "PIS" | "COFINS",
  amountName: "vPIS" | "vCOFINS",
  rateName: "pPIS" | "pCOFINS",
): ParsedTaxValue {
  const group = element(itemTax, groupName);
  const detail = group ? (group.children[0] ?? group) : null;
  return parseTaxValue(detail, {
    baseNames: ["vBC"],
    rateNames: [rateName],
    amountNames: [amountName],
  });
}

function parseIssqn(itemTax: XmlElement | null): ParsedTaxValue {
  const detail = element(itemTax, "ISSQN");
  return parseTaxValue(detail, {
    baseNames: ["vBC"],
    rateNames: ["vAliq"],
    amountNames: ["vISSQN"],
  });
}

function parseItem(detail: XmlElement): ParsedFiscalItem {
  const product = requiredElement(detail, "prod");
  const tax = element(detail, "imposto");
  const { icms, icmsSt } = parseIcms(tax);

  return {
    itemNumber: Number(detail.attributes.get("nItem") ?? ""),
    productCode: requiredValue(product, "cProd"),
    description: requiredValue(product, "xProd"),
    ncm: optionalCode(product, "NCM"),
    cest: optionalCode(product, "CEST"),
    cfop: requiredValue(product, "CFOP"),
    unit: requiredValue(product, "uCom"),
    quantity: decimalQuantity(requiredValue(product, "qCom"), "qCom"),
    grossValueCents: decimalCents(value(product, "vProd"), "vProd"),
    discountCents: decimalCents(value(product, "vDesc"), "vDesc"),
    freightCents: decimalCents(value(product, "vFrete"), "vFrete"),
    insuranceCents: decimalCents(value(product, "vSeg"), "vSeg"),
    otherExpensesCents: decimalCents(value(product, "vOutro"), "vOutro"),
    icms,
    icmsSt,
    ipi: parseIpi(tax),
    pis: parseContribution(tax, "PIS", "vPIS", "pPIS"),
    cofins: parseContribution(tax, "COFINS", "vCOFINS", "pCOFINS"),
    issqn: parseIssqn(tax),
  };
}

function parseParty(node: XmlElement | null, role: string): ParsedParty | null {
  if (!node) return null;

  const cnpj = value(node, "CNPJ");
  const cpf = value(node, "CPF");
  const foreignId = value(node, "idEstrangeiro");
  const document = cnpj ?? cpf ?? foreignId ?? "";
  const documentKind: ParsedParty["documentKind"] = cnpj
    ? "cnpj"
    : cpf
      ? "cpf"
      : foreignId
        ? "id_estrangeiro"
        : "unknown";

  if (documentKind === "cnpj" && !isValidCnpj(document)) xmlError(`CNPJ do ${role} inválido.`);
  if (documentKind === "cpf" && !/^\d{11}$/.test(document)) xmlError(`CPF do ${role} inválido.`);

  return {
    document: documentKind === "cnpj" ? normalizeCnpj(document) : document,
    documentKind,
    name: value(node, "xNome") ?? "",
    stateCode: value(element(node, "enderEmit") ?? element(node, "enderDest"), "UF"),
    municipalityCode: value(element(node, "enderEmit") ?? element(node, "enderDest"), "cMun"),
  };
}

function parseIssueDate(ide: XmlElement): string {
  const raw = value(ide, "dhEmi") ?? value(ide, "dEmi");
  if (!raw) xmlError("data de emissão ausente.");
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(raw)) {
    xmlError("data de emissão inválida.");
  }
  const [yearText = "", monthText = "", dayText = ""] = raw.slice(0, 10).split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth) {
    xmlError("data de emissão inválida.");
  }
  const timestamp = Date.parse(raw);
  if (!Number.isFinite(timestamp)) xmlError("data de emissão inválida.");
  return new Date(timestamp).toISOString();
}

function sum(values: number[]): number {
  const total = values.reduce((result, current) => result + BigInt(current), 0n);
  if (total > BigInt(Number.MAX_SAFE_INTEGER))
    xmlError("total acumulado excede o limite suportado.");
  return Number(total);
}

function totalCents(parent: XmlElement | null, name: string): number {
  return decimalCents(value(parent, name), name);
}

export function parseNfeXml(xml: string, establishmentCnpj?: string): ParsedFiscalDocument {
  const root = parseXml(xml);
  const namespace = root.attributes.get("xmlns");
  if (namespace !== "http://www.portalfiscal.inf.br/nfe") {
    xmlError("namespace fiscal não suportado.");
  }
  let nfe: XmlElement;
  if (root.localName === "nfeProc") {
    nfe = requiredElement(root, "NFe");
  } else if (root.localName === "NFe") {
    nfe = root;
  } else {
    xmlError("raiz deve ser NFe ou nfeProc.");
  }

  const infNFe = requiredElement(nfe, "infNFe");
  const ide = requiredElement(infNFe, "ide");
  const emit = requiredElement(infNFe, "emit");
  const model = requiredValue(ide, "mod");
  if (model !== "55" && model !== "65") xmlError("modelo fiscal não suportado; esperado 55 ou 65.");

  const issuer = parseParty(emit, "emitente");
  if (!issuer || issuer.documentKind !== "cnpj") {
    xmlError("o emitente deve possuir CNPJ para validação da chave de acesso.");
  }
  const accessKey =
    value(element(nfe, "infNFeSupl"), "chNFe") ??
    infNFe.attributes.get("Id")?.replace(/^NFe/i, "") ??
    "";
  const keyParts = parseAccessKey(accessKey);
  if (!keyParts) xmlError("chave de acesso inválida.");
  if (keyParts.model !== model) xmlError("modelo da chave não corresponde ao modelo da nota.");
  if (keyParts.cnpj !== normalizeCnpj(issuer.document)) {
    xmlError("CNPJ do emitente não corresponde à chave de acesso.");
  }

  const recipient = parseParty(element(infNFe, "dest"), "destinatário");
  if (establishmentCnpj !== undefined) {
    if (!isValidCnpj(establishmentCnpj)) xmlError("CNPJ do estabelecimento informado é inválido.");
    const normalizedEstablishmentCnpj = normalizeCnpj(establishmentCnpj);
    if (
      issuer.document !== normalizedEstablishmentCnpj &&
      (recipient?.documentKind !== "cnpj" || recipient.document !== normalizedEstablishmentCnpj)
    ) {
      xmlError("a nota não pertence ao estabelecimento informado como emitente ou destinatário.");
    }
  }

  const details = elements(infNFe, "det");
  if (!details.length) xmlError("a nota não contém itens.");
  const items = details.map(parseItem);
  if (
    items.some(
      (item, index) =>
        !Number.isSafeInteger(item.itemNumber) ||
        item.itemNumber < 1 ||
        (index > 0 && item.itemNumber <= (items[index - 1]?.itemNumber ?? 0)),
    )
  ) {
    xmlError("numeração de itens inválida ou duplicada.");
  }

  const totalNode = element(requiredElement(infNFe, "total"), "ICMSTot");
  if (!totalNode) xmlError("totais ICMSTot ausentes.");
  const issTotals = element(infNFe, "ISSQNtot");
  const productsCents = totalCents(totalNode, "vProd");
  const icmsCents = totalCents(totalNode, "vICMS");
  const pisCents = totalCents(totalNode, "vPIS") + totalCents(issTotals, "vPIS");
  const cofinsCents = totalCents(totalNode, "vCOFINS") + totalCents(issTotals, "vCOFINS");

  const totals = {
    productsCents,
    discountCents: totalCents(totalNode, "vDesc"),
    freightCents: totalCents(totalNode, "vFrete"),
    insuranceCents: totalCents(totalNode, "vSeg"),
    otherExpensesCents: totalCents(totalNode, "vOutro"),
    icmsBaseCents: totalCents(totalNode, "vBC"),
    icmsCents,
    icmsStBaseCents: totalCents(totalNode, "vBCST"),
    icmsStCents: totalCents(totalNode, "vST"),
    ipiCents: totalCents(totalNode, "vIPI"),
    pisCents,
    cofinsCents,
    issBaseCents: totalCents(issTotals, "vBC"),
    issCents: totalCents(issTotals, "vISS"),
    invoiceTotalCents: totalCents(totalNode, "vNF"),
  };

  const itemsGrossSumCents = sum(items.map((item) => item.grossValueCents));
  const icmsItemsSumCents = sum(items.map((item) => item.icms.amountCents));
  const pisItemsSumCents = sum(items.map((item) => item.pis.amountCents));
  const cofinsItemsSumCents = sum(items.map((item) => item.cofins.amountCents));
  const type: ParsedFiscalDocument["documentType"] = model === "55" ? "nfe" : "nfce";
  const protocol = element(element(nfe, "protNFe"), "infProt");
  const documentNumber = requiredValue(ide, "nNF");
  const series = requiredValue(ide, "serie");
  if (!/^\d{1,9}$/.test(documentNumber) || keyParts.number !== documentNumber.padStart(9, "0")) {
    xmlError("número da nota não corresponde à chave de acesso.");
  }
  if (!/^\d{1,3}$/.test(series) || keyParts.series !== series.padStart(3, "0")) {
    xmlError("série da nota não corresponde à chave de acesso.");
  }
  const operationTypeValue = value(ide, "tpNF");
  const operationType: ParsedFiscalDocument["operationType"] =
    operationTypeValue === "0" || operationTypeValue === "1" ? operationTypeValue : null;

  const parsed: ParsedFiscalDocument = {
    documentType: type,
    model,
    accessKey: keyParts.key,
    documentNumber,
    series,
    operationType,
    issuedAt: parseIssueDate(ide),
    natureOfOperation: value(ide, "natOp"),
    protocolNumber: value(protocol, "nProt"),
    issuer,
    recipient,
    totals,
    items,
    consistency: {
      itemsGrossSumCents,
      declaredProductsCents: productsCents,
      productsMatch: itemsGrossSumCents === productsCents,
      icmsItemsSumCents,
      declaredIcmsCents: icmsCents,
      icmsMatch: icmsItemsSumCents === icmsCents,
      pisItemsSumCents,
      declaredPisCents: pisCents,
      pisMatch: pisItemsSumCents === pisCents,
      cofinsItemsSumCents,
      declaredCofinsCents: cofinsCents,
      cofinsMatch: cofinsItemsSumCents === cofinsCents,
    },
  };
  return parsed;
}
