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
  const busy = uploadMutation.isPending;
  const [companyId, setCompanyId] = useState(initialCompanyId ?? "");
  const [establishmentId, setEstablishmentId] = useState(initialEstablishmentId ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [xmlContent, setXmlContent] = useState("");
  const [parsed, setParsed] = useState<ParsedFiscalDocument | null>(null);
  const [matches, setMatches] = useState<EstablishmentMatch[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setCompanyId(initialCompanyId ?? "");
    setEstablishmentId(initialEstablishmentId ?? "");
  }, [initialCompanyId, initialEstablishmentId]);

  const company = organizations.find((entry) => entry.id === companyId) ?? organizations[0];
  const establishments = company?.establishments ?? [];
  const selectedEstablishment = establishments.find((entry) => entry.id === establishmentId);
  const detected = matches.some(
    (match) =>
      match.companyId === company?.id && match.establishmentId === selectedEstablishment?.id,
  );
  const diagnosis = parsed ? diagnoseNcmSegregation(parsed) : null;
  const parsedItems = parsed?.items ?? [];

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
    const form = event.currentTarget;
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

    setBusy(true);
    try {
      await uploadXml({
        data: {
          tenantId,
          organizationId: company.id,
          establishmentId: selectedEstablishment.id,
          filename: file.name,
          xmlContent,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["workspace", tenantId] });
      toast.success("XML armazenado e vinculado ao estabelecimento.");
      setFile(null);
      setXmlContent("");
      setParsed(null);
      setMatches([]);
      form.reset();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "Não foi possível importar o XML.",
      );
    } finally {
      setBusy(false);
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
            {!parsed.consistency.productsMatch && (
              <p className="mt-1 text-warning">
                A soma dos itens diverge do total de produtos declarado no XML.
              </p>
            )}
          </div>
        )}
        {diagnosis && (
          <section
            className={`rounded-md border p-4 ${
              diagnosis.isOutgoingRevenue
                ? "border-warning/30 bg-warning-soft"
                : "border-border bg-muted"
            }`}
            aria-label="Diagnóstico tributário preliminar do XML"
          >
            <h3 className="font-semibold">
              {diagnosis.isOutgoingRevenue
                ? "Alerta de possível segregação tributária"
                : "Diagnóstico de receita indisponível"}
            </h3>
            {diagnosis.isOutgoingRevenue ? (
              <>
                <p className="mt-1 text-sm">
                  {money(diagnosis.monophaseCstIndicatedRevenueCents)} em itens declaram CST 04
                  simultaneamente para PIS e COFINS; {money(diagnosis.icmsStIndicatedRevenueCents)}{" "}
                  apresentam evidência de ICMS-ST no XML.
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  São valores de itens para conferência, não economia calculada. O enquadramento
                  depende da descrição e NCM exatos, legislação vigente, regime e período de
                  apuração. A estimativa de economia no DAS não é calculada sem esses dados e
                  validação no PGDAS-D.
                </p>
                {diagnosis.items.some(
                  (item) => item.ncmProfile.monophaseStatus === "review_required",
                ) && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Há NCM(s) em famílias sujeitas a conferência legal. A família não confirma, por
                    si só, a tributação monofásica ou ICMS-ST.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">
                O XML é uma operação de entrada ou não informa o tipo da operação. Não é tratado
                como receita de venda para estimar segregação no DAS.
              </p>
            )}
          </section>
        )}
        {diagnosis && parsedItems.length > 0 && (
          <section className="rounded-md border border-border" aria-label="Análise fiscal por item">
            <div className="border-b border-border p-4">
              <h3 className="font-semibold">Análise item a item</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Revise as evidências declaradas no XML e abra a pesquisa de NCM com o código já
                preenchido.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="data-table min-w-[72rem]">
                <thead>
                  <tr>
                    <th>Item / produto</th>
                    <th>NCM / CFOP</th>
                    <th>Valor após descontos</th>
                    <th>PIS / COFINS</th>
                    <th>ICMS-ST</th>
                    <th>Próxima ação</th>
                  </tr>
                </thead>
                <tbody>
                  {diagnosis.items.map((item) => {
                    const source = parsedItems.find(
                      (candidate) => candidate.itemNumber === item.itemNumber,
                    );
                    return (
                      <tr key={item.itemNumber}>
                        <td>
                          <span className="font-medium">
                            {item.itemNumber} · {source?.description ?? "Produto não identificado"}
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            Código {source?.productCode ?? "não informado"}
                          </span>
                        </td>
                        <td>
                          <span className="font-mono">{item.ncm ?? "NCM ausente"}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            CFOP {source?.cfop ?? "não informado"}
                          </span>
                        </td>
                        <td>{money(item.revenueCents)}</td>
                        <td>
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs ${
                              item.monophaseCstIndicated
                                ? "bg-warning-soft text-warning"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {item.monophaseCstIndicated
                              ? "CST 04 nos dois tributos"
                              : `CST ${source?.pis.cstOrCsosn ?? "—"} / ${source?.cofins.cstOrCsosn ?? "—"}`}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs ${
                              item.icmsStIndicated
                                ? "bg-info-soft text-info"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {item.icmsStIndicated
                              ? "Evidência declarada"
                              : "Sem evidência no XML"}
                          </span>
                        </td>
                        <td>
                          {item.ncm ? (
                            <Button asChild variant="ghost" size="sm">
                              <Link
                                to="/tools/ncm"
                                search={{
                                  workspace: tenantId,
                                  company: company?.id,
                                  establishment: selectedEstablishment?.id,
                                  ncm: item.ncm,
                                }}
                              >
                                Revisar NCM
                              </Link>
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Informar NCM</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="border-t border-border p-4 text-xs text-muted-foreground">
              A tabela organiza evidências do documento; não atribui enquadramento legal nem altera
              valores de tributos.
            </p>
          </section>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive break-words">
            {error}
          </p>
        )}
        <Button
          type="submit"
          className="self-start"
          disabled={busy || !parsed || !selectedEstablishment || !detected}
        >
          {busy ? "Enviando…" : "Importar XML"}
        </Button>
      </form>
    </section>
  );
}
