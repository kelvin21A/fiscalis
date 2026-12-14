import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, FileCheck2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { documentStatusLabels, type FiscalDocumentStatus } from "./document-schemas";
import { fiscalDocumentQuery } from "./document-queries";
import { DocumentAnalysis } from "./document-analysis";

const money = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);

const dateTime = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(
    new Date(value),
  );

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium">{value || "Não informado"}</dd>
    </div>
  );
}

export function DocumentDetailPanel({
  tenantId,
  documentId,
}: {
  tenantId: string;
  documentId: string;
}) {
  const { data: detail } = useSuspenseQuery(fiscalDocumentQuery(tenantId, documentId));
  const parsed = detail.parsed;
  const contextSearch = {
    workspace: tenantId,
    company: detail.organizationId,
    establishment: detail.establishmentId ?? undefined,
  };
  const statusLabel = documentStatusLabels[detail.status as FiscalDocumentStatus] ?? detail.status;

  return (
    <div>
      <Button asChild variant="ghost" size="sm" className="mb-2">
        <Link to="/documents" search={contextSearch}>
          <ArrowLeft size={15} />
          Documentos fiscais
        </Link>
      </Button>

      <section className="data-section">
        <div className="section-head">
          <div>
            <h2 className="flex items-center gap-2">
              <FileCheck2 size={18} />
              {parsed
                ? `${parsed.documentType.toUpperCase()} · Nota ${parsed.documentNumber}`
                : detail.originalFilename}
            </h2>
            <p>Importado em {dateTime(detail.createdAt)} · {statusLabel}</p>
          </div>
          {parsed && <span className="live-label">Análise preservada</span>}
        </div>

        {parsed ? (
          <div className="space-y-5">
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Detail label="Emitente" value={`${parsed.issuer.name} · ${parsed.issuer.document}`} />
              <Detail
                label="Destinatário"
                value={
                  parsed.recipient
                    ? `${parsed.recipient.name} · ${parsed.recipient.document}`
                    : "Não informado"
                }
              />
              <Detail label="Emissão" value={dateTime(parsed.issuedAt)} />
              <Detail label="Total da nota" value={money(parsed.totals.invoiceTotalCents)} />
              <Detail label="Natureza da operação" value={parsed.natureOfOperation ?? ""} />
              <Detail label="Série / modelo" value={`${parsed.series} / ${parsed.model}`} />
              <Detail label="Itens" value={String(parsed.items.length)} />
              <Detail label="Versão do leitor" value={detail.parserVersion ?? ""} />
            </dl>
            <div className="rounded-md border border-border bg-muted p-3 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Chave de acesso</span>
              <p className="mt-1 break-all font-mono">{parsed.accessKey}</p>
            </div>
          </div>
        ) : (
          <div className="rounded-md border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
            Este documento foi importado antes do armazenamento da análise estruturada. O XML
            original continua privado, mas os itens precisam ser importados novamente para abrir a
            análise item a item.
          </div>
        )}
      </section>

      {parsed && (
        <section className="data-section space-y-5">
          <DocumentAnalysis
            document={parsed}
            tenantId={tenantId}
            companyId={detail.organizationId}
            establishmentId={detail.establishmentId ?? undefined}
          />
        </section>
      )}
    </div>
  );
}
