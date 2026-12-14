import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeCnpj } from "./cnpj";
import { MAX_FISCAL_XML_BYTES } from "./document-schemas";
import { parseNfeXml } from "./nfe-parser";
import {
  buildDocumentPersistencePayload,
  toFiscalDocumentDetail,
} from "./document-persistence";

const fiscalXmlUploadSchema = z.object({
  tenantId: z.string().uuid(),
  organizationId: z.string().uuid(),
  establishmentId: z.string().uuid().optional(),
  filename: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .refine(
      (filename) => filename.toLowerCase().endsWith(".xml"),
      "Envie um arquivo com extensão .xml.",
    ),
  xmlContent: z
    .string()
    .min(1)
    .refine(
      (content) => new TextEncoder().encode(content).byteLength <= MAX_FISCAL_XML_BYTES,
      "O arquivo XML excede o limite de 2 MB.",
    ),
});

function sha256Hex(data: Uint8Array): Promise<string> {
  const buffer = new ArrayBuffer(data.byteLength);
  new Uint8Array(buffer).set(data);
  return crypto.subtle
    .digest("SHA-256", buffer)
    .then((digest) =>
      Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(""),
    );
}

export const uploadFiscalXml = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(fiscalXmlUploadSchema)
  .handler(async ({ data, context }) => {
    const { data: establishments, error: establishmentsError } = await context.supabase
      .from("establishments")
      .select("id,cnpj")
      .eq("tenant_id", data.tenantId)
      .eq("organization_id", data.organizationId);
    if (establishmentsError)
      throw new Error("Não foi possível validar os estabelecimentos e sua permissão.");

    const parsed = parseNfeXml(data.xmlContent);
    const issuerCnpj = normalizeCnpj(parsed.issuer.document);
    const recipientCnpj =
      parsed.recipient?.documentKind === "cnpj" ? normalizeCnpj(parsed.recipient.document) : null;
    const matchingEstablishments = (establishments ?? []).filter((establishment) => {
      const establishmentCnpj = normalizeCnpj(establishment.cnpj);
      return establishmentCnpj === issuerCnpj || establishmentCnpj === recipientCnpj;
    });

    const establishment = data.establishmentId
      ? matchingEstablishments.find((entry) => entry.id === data.establishmentId)
      : matchingEstablishments.length === 1
        ? matchingEstablishments[0]
        : undefined;
    if (!establishment) {
      if (matchingEstablishments.length > 1 && !data.establishmentId) {
        throw new Error(
          "Mais de um estabelecimento corresponde ao XML. Selecione um estabelecimento.",
        );
      }
      throw new Error(
        "O emitente/destinatário do XML não corresponde ao estabelecimento selecionado neste ambiente.",
      );
    }

    const { data: duplicate, error: duplicateError } = await context.supabase
      .from("fiscal_documents")
      .select("id")
      .eq("tenant_id", data.tenantId)
      .eq("organization_id", data.organizationId)
      .eq("access_key", parsed.accessKey)
      .maybeSingle();
    if (duplicateError) throw new Error("Não foi possível verificar se a nota já foi importada.");
    if (duplicate) throw new Error("Esta nota já foi importada para a empresa.");

    const documentId = crypto.randomUUID();
    const safeFilename = data.filename
      .replace(/[\\/:*?"<>|]/g, "_")
      .replace(/^\.+/, "document")
      .slice(0, 180);
    const storagePath = `${data.tenantId}/${data.organizationId}/${documentId}/${safeFilename}`;
    const content = new TextEncoder().encode(data.xmlContent);
    const sha256 = await sha256Hex(content);
    const storage = context.supabase.storage.from("fiscal-documents");
    const upload = await storage.upload(storagePath, content, {
      contentType: "application/xml",
      upsert: false,
    });
    if (upload.error) throw new Error("Não foi possível armazenar o XML fiscal privado.");

    const persistence = buildDocumentPersistencePayload({
      documentId,
      tenantId: data.tenantId,
      organizationId: data.organizationId,
      establishmentId: establishment.id,
      filename: data.filename,
      storagePath,
      sha256,
      parsed,
    });
    const stored = await context.supabase.rpc("store_fiscal_document", {
      p_document: persistence.document,
      p_items: persistence.items,
    });
    if (stored.error) {
      const cleanup = await storage.remove([storagePath]);
      if (cleanup.error) {
        throw new Error(
          "O XML foi armazenado, mas a análise não foi salva e a limpeza automática falhou. Contate o suporte.",
        );
      }
      throw new Error(
        "Não foi possível registrar a análise da nota fiscal. Verifique sua permissão e tente novamente.",
      );
    }

    return {
      documentId: stored.data,
      establishmentId: establishment.id,
      documentType: parsed.documentType,
      accessKey: parsed.accessKey,
      documentNumber: parsed.documentNumber,
      issuedAt: parsed.issuedAt,
      itemCount: parsed.items.length,
      invoiceTotalCents: parsed.totals.invoiceTotalCents,
      consistency: parsed.consistency,
    };
  });

const fiscalDocumentLookupSchema = z.object({
  tenantId: z.string().uuid(),
  documentId: z.string().uuid(),
});

export const loadFiscalDocument = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(fiscalDocumentLookupSchema)
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("fiscal_documents")
      .select("*, fiscal_document_items(*, fiscal_document_taxes(*))")
      .eq("tenant_id", data.tenantId)
      .eq("id", data.documentId)
      .maybeSingle();
    if (result.error) throw new Error("Não foi possível carregar a análise do documento.");
    if (!result.data) throw new Error("Documento fiscal não encontrado neste ambiente.");
    return toFiscalDocumentDetail(result.data);
  });
