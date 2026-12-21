import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import type { ParsedFiscalDocument } from "./document-schemas";
import { diagnoseNcmSegregation } from "./ncm-engine";

const money = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);

export function DocumentAnalysis({
  document,
  tenantId,
  companyId,
  establishmentId,
}: {
  document: ParsedFiscalDocument;
  tenantId: string;
  companyId?: string | undefined;
  establishmentId?: string | undefined;
}) {
  const diagnosis = diagnoseNcmSegregation(document);
  const consistencyAlerts = [
    [!document.consistency.productsMatch, "A soma dos itens diverge do total de produtos declarado."],
    [!document.consistency.icmsMatch, "A soma do ICMS dos itens diverge do total declarado."],
    [!document.consistency.pisMatch, "A soma do PIS dos itens diverge do total declarado."],
    [
      !document.consistency.cofinsMatch,
      "A soma da COFINS dos itens diverge do total declarado.",
    ],
  ].filter(([visible]) => visible);

  return (
    <>
      {consistencyAlerts.length > 0 && (
        <section
          className="rounded-md border border-warning/30 bg-warning-soft p-4 text-sm text-warning"
          aria-label="Divergências de consistência do XML"
        >
          <h3 className="font-semibold">Confira as divergências antes de usar os valores</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {consistencyAlerts.map(([, message]) => (
              <li key={String(message)}>{message}</li>
            ))}
          </ul>
        </section>
      )}

      <section
        className={`rounded-md border p-4 ${
          diagnosis.isOutgoingRevenue &&
          (diagnosis.monophaseCstIndicatedRevenueCents > 0 ||
            diagnosis.icmsStIndicatedRevenueCents > 0)
            ? "border-warning/30 bg-warning-soft"
            : "border-border bg-muted"
        }`}
        aria-label="Diagnóstico tributário preliminar do XML"
      >
        <h3 className="font-semibold">
          {!diagnosis.isOutgoingRevenue
            ? "Diagnóstico de receita indisponível"
            : diagnosis.monophaseCstIndicatedRevenueCents > 0 ||
                diagnosis.icmsStIndicatedRevenueCents > 0
              ? "Alerta de possível segregação tributária"
              : "Nenhuma evidência confirmada de segregação"}
        </h3>
        {diagnosis.isOutgoingRevenue ? (
          <>
            <p className="mt-1 text-sm">
              {diagnosis.monophaseCstIndicatedRevenueCents > 0
                ? `${money(diagnosis.monophaseCstIndicatedRevenueCents)} em itens declaram CST 04 simultaneamente para PIS e COFINS.`
                : "Nenhum item declara CST 04 simultaneamente para PIS e COFINS."}
              {" "}
              {diagnosis.icmsStIndicatedRevenueCents > 0
                ? `${money(diagnosis.icmsStIndicatedRevenueCents)} apresentam evidência de ICMS-ST no XML.`
                : "Nenhum item apresenta evidência de ICMS-ST no XML."}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              São valores de itens para conferência, não economia calculada. O enquadramento depende
              da descrição e NCM exatos, legislação vigente, regime e período de apuração. A
              estimativa de economia no DAS não é calculada sem esses dados e validação no PGDAS-D.
            </p>
            {diagnosis.items.some(
              (item) => item.ncmProfile.monophaseStatus === "review_required",
            ) && (
              <p className="mt-2 text-xs text-muted-foreground">
                Há NCM(s) em famílias sujeitas a conferência legal. A família não confirma, por si
                só, a tributação monofásica ou ICMS-ST.
              </p>
            )}
          </>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            O XML é uma operação de entrada ou não informa o tipo da operação. Não é tratado como
            receita de venda para estimar segregação no DAS.
          </p>
        )}
      </section>

      {document.items.length > 0 && (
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
                  const source = document.items.find(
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
                          {item.icmsStIndicated ? "Evidência declarada" : "Sem evidência no XML"}
                        </span>
                      </td>
                      <td>
                        {item.ncm ? (
                          <Button asChild variant="ghost" size="sm">
                            <Link
                              to="/tools/ncm"
                              search={{
                                workspace: tenantId,
                                company: companyId,
                                establishment: establishmentId,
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
    </>
  );
}
