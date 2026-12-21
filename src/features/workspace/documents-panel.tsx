import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_FISCAL_XML_BYTES, type ParsedFiscalDocument } from "./document-schemas";
import { normalizeCnpj } from "./cnpj";
import { parseNfeXml } from "./nfe-parser";
import { SefazStatusBadge } from "./sefaz-status-badge";
import { uploadFiscalXml } from "./documents.functions";
import { DocumentAnalysis } from "./document-analysis";
import type { WorkspaceData } from "./queries";

interface EstablishmentMatch {
  companyId: string;
  establishmentId: string;
}

function findEstablishmentMatches(
  parsed: ParsedFiscalDocument,
  organizations: WorkspaceData["organizations"],
): EstablishmentMatch[] {
  const cnpjs = new Set([normalizeCnpj(parsed.issuer.document)]);
  if (parsed.recipient?.documentKind === "cnpj") {
    cnpjs.add(normalizeCnpj(parsed.recipient.document));
  }
  return organizations.flatMap((organization) =>
    organization.establishments
      .filter((establishment) => cnpjs.has(normalizeCnpj(establishment.cnpj)))
      .map((establishment) => ({
        companyId: organization.id,
        establishmentId: establishment.id,
      })),
  );
}

const money = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);

export function DocumentsPanel({
  tenantId,
  organizations,
  initialCompanyId,
  initialEstablishmentId,
}: {
  tenantId: string;
  organizations: WorkspaceData["organizations"];
  initialCompanyId?: string | undefined;
  initialEstablishmentId?: string | undefined;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const uploadXml = useServerFn(uploadFiscalXml);
  const uploadMutation = useMutation({ mutationFn: uploadXml });
  const initialCompany =
    organizations.find((entry) => entry.id === initialCompanyId) ?? organizations[0];
  const initialEstablishment =
    initialCompany?.establishments.find((entry) => entry.id === initialEstablishmentId) ??
    initialCompany?.establishments[0];
  const [companyId, setCompanyId] = useState(initialCompany?.id ?? "");
  const [establishmentId, setEstablishmentId] = useState(initialEstablishment?.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [xmlContent, setXmlContent] = useState("");
  const [parsed, setParsed] = useState<ParsedFiscalDocument | null>(null);
  const [matches, setMatches] = useState<EstablishmentMatch[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const nextCompany =
      organizations.find((entry) => entry.id === initialCompanyId) ?? organizations[0];
    const nextEstablishment =
      nextCompany?.establishments.find((entry) => entry.id === initialEstablishmentId) ??
      nextCompany?.establishments[0];
    setCompanyId(nextCompany?.id ?? "");
    setEstablishmentId(nextEstablishment?.id ?? "");
  }, [initialCompanyId, initialEstablishmentId, organizations]);

  const company = organizations.find((entry) => entry.id === companyId) ?? organizations[0];
  const establishments = company?.establishments ?? [];
  const selectedEstablishment = establishments.find((entry) => entry.id === establishmentId);
  const detected = matches.some(
    (match) =>
      match.companyId === company?.id && match.establishmentId === selectedEstablishment?.id,
  );

  const readXmlFile = async (selectedFile: File | null) => {
    setFile(selectedFile);
    setXmlContent("");
    setParsed(null);
    setMatches([]);
    setError("");
    if (!selectedFile) return;
    if (!selectedFile.name.toLowerCase().endsWith(".xml")) {
      setError("Selecione um arquivo com extensão .xml.");
      return;
    }
    if (selectedFile.size === 0 || selectedFile.size > MAX_FISCAL_XML_BYTES) {
      setError("O XML deve ter entre 1 byte e 2 MB.");
      return;
    }

    try {
      const content = new TextDecoder("utf-8", { fatal: true }).decode(
        await selectedFile.arrayBuffer(),
      );
      const parsedDocument = parseNfeXml(content);
      const matchesForDocument = findEstablishmentMatches(parsedDocument, organizations);
      setXmlContent(content);
      setParsed(parsedDocument);
      setMatches(matchesForDocument);
      if (matchesForDocument.length === 1) {
        const [match] = matchesForDocument;
        if (match) {
          setCompanyId(match.companyId);
          setEstablishmentId(match.establishmentId);
        }
      } else if (matchesForDocument.length === 0) {
        setError(
          "Nenhum estabelecimento deste ambiente corresponde ao emitente ou destinatário do XML.",
        );
      }
    } catch (parseError) {
      setError(
        parseError instanceof Error ? parseError.message : "Não foi possível ler o XML fiscal.",
      );
    }
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!file || !parsed || !company || !selectedEstablishment) {
      setError("Selecione o XML e confirme a empresa e o estabelecimento correspondentes.");
      return;
    }
    if (
      !matches.some(
        (match) =>
          match.companyId === company.id && match.establishmentId === selectedEstablishment.id,
      )
    ) {
      setError("O estabelecimento selecionado não corresponde ao emitente ou destinatário do XML.");
      return;
    }

    try {
      const result = await uploadMutation.mutateAsync({
        data: {
          tenantId,
          organizationId: company.id,
          establishmentId: selectedEstablishment.id,
          filename: file.name,
          xmlContent,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["workspace", tenantId] });
      toast.success("XML e análise item a item armazenados com segurança.");
      await navigate({
        to: "/documents/$documentId",
        params: { documentId: result.documentId },
        search: {
          workspace: tenantId,
          company: company.id,
          establishment: selectedEstablishment.id,
        },
      });
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "Não foi possível importar o XML.",
      );
    }
  };

  return (
    <section className="data-section">
      <div className="section-head">
        <div>
          <h2>Importar NF-e / NFC-e</h2>
          <p>O estabelecimento é identificado pelo CNPJ do emitente ou destinatário.</p>
        </div>
        <SefazStatusBadge
          uf={selectedEstablishment?.state_code}
          documentType={parsed?.documentType ?? "nfe"}
        />
      </div>
      <form className="form-stack" onSubmit={(event) => void onSubmit(event)}>
        <label>
          Arquivo XML (máximo 2 MB)
          <Input
            type="file"
            accept=".xml,application/xml,text/xml"
            onChange={(event) => void readXmlFile(event.target.files?.[0] ?? null)}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Empresa
            <select
              aria-label="Empresa do documento"
              value={company?.id ?? ""}
              onChange={(event) => {
                setCompanyId(event.target.value);
                setEstablishmentId("");
              }}
            >
              <option value="" disabled>
                Selecione uma empresa
              </option>
              {organizations.map((organization) => (
                <option key={organization.id} value={organization.id}>
                  {organization.trade_name || organization.legal_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Estabelecimento
            <select
              aria-label="Estabelecimento do documento"
              value={selectedEstablishment?.id ?? ""}
              onChange={(event) => setEstablishmentId(event.target.value)}
            >
              <option value="" disabled>
                Selecione um estabelecimento
              </option>
              {establishments.map((establishment) => (
                <option key={establishment.id} value={establishment.id}>
                  {establishment.name} · {establishment.cnpj}
                </option>
              ))}
            </select>
          </label>
        </div>
        {detected && parsed && (
          <p className="text-sm text-primary" role="status">
            Estabelecimento identificado pelo CNPJ do{" "}
            {normalizeCnpj(parsed.issuer.document) ===
            normalizeCnpj(selectedEstablishment?.cnpj ?? "")
              ? "emitente"
              : "destinatário"}
            .
          </p>
        )}
        {parsed && (
          <div className="rounded-md border border-border bg-muted p-3 text-sm">
            <p className="font-medium">
              {parsed.documentType.toUpperCase()} · Nota {parsed.documentNumber}
            </p>
            <p className="text-muted-foreground">Chave {parsed.accessKey}</p>
            <p className="text-muted-foreground">
              {parsed.items.length} item(ns) · Total {money(parsed.totals.invoiceTotalCents)}
            </p>
          </div>
        )}
        {parsed && (
          <DocumentAnalysis
            document={parsed}
            tenantId={tenantId}
            companyId={company?.id}
            establishmentId={selectedEstablishment?.id}
          />
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive break-words">
            {error}
          </p>
        )}
        <Button
          type="submit"
          className="self-start"
          disabled={uploadMutation.isPending || !parsed || !selectedEstablishment || !detected}
        >
          {uploadMutation.isPending ? "Enviando…" : "Importar XML"}
        </Button>
      </form>
    </section>
  );
}
