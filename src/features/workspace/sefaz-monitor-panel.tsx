import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Activity, RefreshCw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getNationalSefazStatus, type NationalSefazStatusResponse } from "./sefaz.functions";
import { FEDERATIVE_UNITS, type FederativeUnit } from "./sefaz-monitor";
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

const stateNames: Record<FederativeUnit, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};

function serviceStatus(status: HealthStatus | null, label: string): ReactNode {
  const colors: Record<HealthStatus, string> = {
    operacional: "bg-primary",
    instavel: "bg-warning",
    indisponivel: "bg-destructive",
  };
  if (!status) {
    return (
      <span className="text-muted-foreground" aria-label={`${label}: sem dado`}>
        —
      </span>
    );
  }
  return (
    <span
      className={`mx-auto block h-3 w-3 rounded-full ${colors[status]}`}
      role="img"
      aria-label={`${label}: ${statusLabels[status]}`}
      title={`${label}: ${statusLabels[status]}`}
    />
  );
}

function statusHasAlert(
  services: NationalSefazStatusResponse["states"][number]["services"],
): boolean {
  return Object.values(services).some((service) => service.status !== "operacional");
}

export function SefazNationalMonitorPanel() {
  const getNationalStatus = useServerFn(getNationalSefazStatus);
  const [result, setResult] = useState<NationalSefazStatusResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"all" | "alerts">("all");
  const [search, setSearch] = useState("");

  const refresh = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      setError("");
      try {
        setResult(await getNationalStatus({ data: { forceRefresh } }));
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Não foi possível consultar a disponibilidade nacional.",
        );
      } finally {
        setLoading(false);
      }
    },
    [getNationalStatus],
  );

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const counts = useMemo(() => {
    const states = result?.states ?? [];
    return {
      operacional: states.filter((entry) => entry.services.autorizacao.status === "operacional")
        .length,
      instavel: states.filter((entry) => entry.services.autorizacao.status === "instavel").length,
      indisponivel: states.filter((entry) => entry.services.autorizacao.status === "indisponivel")
        .length,
      semDado: states.filter((entry) => entry.services.autorizacao.status === null).length,
    };
  }, [result]);

  const visibleStates = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    return (result?.states ?? []).filter((entry) => {
      const matchesFilter = filter === "all" || statusHasAlert(entry.services);
      const matchesSearch =
        !term ||
        entry.uf.toLowerCase().includes(term) ||
        stateNames[entry.uf].toLocaleLowerCase("pt-BR").includes(term) ||
        entry.authorizerLabel.toLocaleLowerCase("pt-BR").includes(term);
      return matchesFilter && matchesSearch;
    });
  }, [filter, result, search]);

  return (
    <section className="data-section">
      <div className="section-head">
        <div>
          <h2 className="flex items-center gap-2">
            <Activity size={18} />
            Monitor nacional SEFAZ
          </h2>
          <p>
            Feed oficial da NF-e para as 27 UFs e servidores SVC · cache de 60 segundos · latência
            referente à consulta do portal
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refresh(true)}
          disabled={loading}
        >
          <RefreshCw className={loading ? "animate-spin" : ""} size={15} />
          Atualizar agora
        </Button>
      </div>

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
          {result.sourceError} A falha do monitor não confirma indisponibilidade da SEFAZ.
        </p>
      )}

      <div className="metric-grid mt-5">
        {(
          [
            ["Operacionais", counts.operacional, "text-primary"],
            ["Instáveis", counts.instavel, "text-warning"],
            ["Indisponíveis", counts.indisponivel, "text-destructive"],
          ] as const
        ).map(([label, count, color]) => (
          <div className="metric" key={label}>
            <div className="metric-label">{label}</div>
            <div className={`metric-value ${color}`}>{count}</div>
            <div className="metric-detail">Serviço de autorização nas UFs</div>
          </div>
        ))}
        {(["SVC-AN", "SVC-RS"] as const).map((code) => {
          const contingency = result?.contingencies.find((entry) => entry.code === code);
          return (
            <div className="metric" key={code}>
              <div className="metric-label">Contingência {code}</div>
              <div className="metric-value text-lg">
                {contingency ? (
                  <StatusIndicator status={result?.sourceAvailable ? contingency.status : null} />
                ) : (
                  "—"
                )}
              </div>
              <div className="metric-detail">Autorização no servidor virtual</div>
            </div>
          );
        })}
      </div>

      {counts.semDado > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Sem informação de autorização para {counts.semDado} UF(s).
        </p>
      )}

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar UFs">
          <Button
            type="button"
            size="sm"
            variant={filter === "all" ? "default" : "outline"}
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
          >
            Todas
          </Button>
          <Button
            type="button"
            size="sm"
            variant={filter === "alerts" ? "default" : "outline"}
            aria-pressed={filter === "alerts"}
            onClick={() => setFilter("alerts")}
          >
            Instáveis / com alertas
          </Button>
        </div>
        <Input
          className="max-w-xs"
          aria-label="Buscar UF ou autorizador"
          placeholder="Buscar UF ou autorizador…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="data-table min-w-[66rem]">
          <thead>
            <tr>
              <th>UF / Estado e autorizador</th>
              <th className="text-center">Autorização</th>
              <th className="text-center">Retorno</th>
              <th className="text-center">Consulta protocolo</th>
              <th className="text-center">Status serviço</th>
              <th>Latência do portal</th>
              <th>Contingência</th>
            </tr>
          </thead>
          <tbody>
            {visibleStates.map((entry) => (
              <tr key={entry.uf}>
                <td>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-secondary px-2 py-1 text-xs font-semibold">
                      {entry.uf}
                    </span>
                    <span className="font-medium">{stateNames[entry.uf]}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {entry.authorizerKind} · {entry.authorizerLabel}
                  </span>
                </td>
                <td className="text-center">
                  {serviceStatus(entry.services.autorizacao.status, `${entry.uf} autorização`)}
                </td>
                <td className="text-center">
                  {serviceStatus(entry.services.ret_autorizacao.status, `${entry.uf} retorno`)}
                </td>
                <td className="text-center">
                  {serviceStatus(
                    entry.services.consulta_protocolo.status,
                    `${entry.uf} consulta protocolo`,
                  )}
                </td>
                <td className="text-center">
                  {serviceStatus(entry.services.status_servico.status, `${entry.uf} status`)}
                </td>
                <td>{entry.latencyMs === null ? "—" : `${entry.latencyMs} ms`}</td>
                <td>{entry.contingencyAuthorizer}</td>
              </tr>
            ))}
            {visibleStates.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-muted-foreground">
                  {loading
                    ? "Carregando disponibilidade nacional…"
                    : "Nenhuma UF corresponde aos filtros."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {result && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>
            Última verificação oficial: {result.officialLastVerification ?? "não informada"} ·{" "}
            {result.checkedAt}
            {result.cached ? " · cache" : ""}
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
      )}
    </section>
  );
}
