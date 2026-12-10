import { Activity, RefreshCw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSefazStatus } from "./use-sefaz-status";
import type { HealthStatus, ServiceKind } from "./sefaz-monitor";

const serviceLabels: Record<ServiceKind, string> = {
  autorizacao: "Autorização",
  ret_autorizacao: "Retorno da autorização",
  consulta_protocolo: "Consulta de protocolo",
  status_servico: "Status do serviço",
};

const statusLabels: Record<HealthStatus, string> = {
  operacional: "Operacional",
  instavel: "Instável",
  indisponivel: "Indisponível",
};

const statusClasses: Record<HealthStatus, string> = {
  operacional: "border-primary/20 bg-success-soft text-primary",
  instavel: "border-warning/30 bg-warning-soft text-warning",
  indisponivel: "border-destructive/30 bg-destructive/10 text-destructive",
};

function StatusIndicator({ status }: { status: HealthStatus | null }) {
  if (!status) {
    return <span className="text-sm text-muted-foreground">Sem dado</span>;
  }
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium ${statusClasses[status]}`}
    >
      <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />
      {statusLabels[status]}
    </span>
  );
}

export function SefazMonitorPanel({ uf }: { uf: string | null | undefined }) {
  const { result, error, loading, refresh } = useSefazStatus(uf);

  return (
    <section className="data-section">
      <div className="section-head">
        <div>
          <h2 className="flex items-center gap-2">
            <Activity size={18} />
            Disponibilidade dos autorizadores
          </h2>
          <p>
            Monitor oficial da NF-e · UF {uf?.toUpperCase() ?? "não selecionada"} · atualização
            automática a cada 60 segundos
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refresh()}
          disabled={loading || !uf}
        >
          <RefreshCw className={loading ? "animate-spin" : ""} size={15} />
          Atualizar
        </Button>
      </div>

      {!uf && (
        <p className="rounded-md border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
          Selecione um estabelecimento com UF cadastrada para consultar o monitor.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {result && !result.sourceAvailable && (
        <p
          role="status"
          className="rounded-md border border-warning/30 bg-warning-soft p-4 text-sm text-warning"
        >
          {result.sourceError} A falha do monitor não confirma indisponibilidade da SEFAZ; aguarde
          antes de considerar contingência.
        </p>
      )}

      {result && (
        <>
          <div className="metric-grid mt-5">
            <div className="metric">
              <div className="metric-label">Autorizador de origem</div>
              <div className="metric-value text-lg">{result.authorizer}</div>
              <div className="metric-detail">UF {result.uf}</div>
            </div>
            <div className="metric">
              <div className="metric-label">Contingência prevista</div>
              <div className="metric-value text-lg">{result.contingencyAuthorizer}</div>
              <div className="metric-detail">Confirmar ativação oficial antes de usar</div>
            </div>
            <div className="metric">
              <div className="metric-label">Consulta ao monitor</div>
              <div className="metric-value text-lg">
                {result.latencyMs === null ? "—" : `${result.latencyMs} ms`}
              </div>
              <div className="metric-detail">
                {result.cached ? "Resultado em cache" : "Tempo de resposta do portal"}
              </div>
            </div>
            <div className="metric">
              <div className="metric-label">cStat</div>
              <div className="metric-value text-lg">Não publicado</div>
              <div className="metric-detail">A fonte disponibiliza indicadores visuais</div>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="data-table min-w-[36rem]">
              <thead>
                <tr>
                  <th>Serviço</th>
                  <th>Autorizador de origem</th>
                  <th>cStat</th>
                </tr>
              </thead>
              <tbody>
                {(
                  Object.entries(result.services) as [
                    ServiceKind,
                    (typeof result.services)[ServiceKind],
                  ][]
                ).map(([kind, service]) => (
                  <tr key={kind}>
                    <td className="font-medium">{serviceLabels[kind]}</td>
                    <td>
                      <StatusIndicator status={result.sourceAvailable ? service.status : null} />
                    </td>
                    <td className="text-muted-foreground">Não publicado pelo portal</td>
                  </tr>
                ))}
                <tr>
                  <td className="font-medium">Autorização na SVC</td>
                  <td>
                    <StatusIndicator
                      status={result.sourceAvailable ? result.contingencyStatus : null}
                    />
                  </td>
                  <td className="text-muted-foreground">Não publicado pelo portal</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div
            className={`mt-5 rounded-md border p-4 ${
              result.recommendation.advice === "NORMAL"
                ? "border-primary/20 bg-success-soft text-primary"
                : result.recommendation.advice === "ATIVAR_CONTINGENCIA"
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : "border-warning/30 bg-warning-soft text-warning"
            }`}
            role="status"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 shrink-0" size={18} />
              <div>
                <p className="font-semibold">
                  {result.recommendation.advice === "NORMAL"
                    ? "Fluxo normal"
                    : result.recommendation.advice === "ATIVAR_CONTINGENCIA"
                      ? "Indisponibilidade confirmada"
                      : "Aguardar antes de emitir em contingência"}
                </p>
                <p className="mt-1 text-sm">{result.recommendation.message}</p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>
              Última verificação do portal: {result.officialLastVerification ?? "não informada"}
            </span>
            <a
              className="text-primary underline underline-offset-4"
              href={result.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              Conferir no monitor oficial
            </a>
          </div>
        </>
      )}
    </section>
  );
}
