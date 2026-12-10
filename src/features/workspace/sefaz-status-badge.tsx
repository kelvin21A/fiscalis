import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useServerFn } from "@tanstack/react-start";
import { getSefazStatus, type SefazStatusResponse } from "./sefaz.functions";
import { isFederativeUnit, type HealthStatus, type ServiceKind } from "./sefaz-monitor";

const serviceLabels: Record<ServiceKind, string> = {
  autorizacao: "Autorização",
  ret_autorizacao: "Retorno da autorização",
  consulta_protocolo: "Consulta de protocolo",
  status_servico: "Status do serviço",
};

const healthLabels: Record<HealthStatus, string> = {
  operacional: "Operacional",
  instavel: "Instável",
  indisponivel: "Indisponível",
};

function statusStyle(status: HealthStatus | null): string {
  if (status === "operacional") return "bg-success-soft text-primary border-primary/20";
  if (status === "instavel") return "bg-warning-soft text-warning border-warning/30";
  if (status === "indisponivel") return "bg-destructive/10 text-destructive border-destructive/30";
  return "bg-muted text-muted-foreground border-border";
}

function dotStyle(status: HealthStatus | null): string {
  if (status === "operacional") return "bg-primary";
  if (status === "instavel") return "bg-warning";
  if (status === "indisponivel") return "bg-destructive";
  return "bg-muted-foreground";
}

function overallStatus(result: SefazStatusResponse | null): HealthStatus | null {
  if (!result?.sourceAvailable) return null;
  if (result.recommendation.advice === "NORMAL") return "operacional";
  if (result.recommendation.advice === "ATIVAR_CONTINGENCIA") return "indisponivel";
  return "instavel";
}

export function SefazStatusBadge({
  uf,
  documentType = "nfe",
}: {
  uf: string | null | undefined;
  documentType?: "nfe" | "nfce";
}) {
  const queryStatus = useServerFn(getSefazStatus);
  const [result, setResult] = useState<SefazStatusResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!uf || !isFederativeUnit(uf.toUpperCase())) {
      setResult(null);
      setError("");
      return;
    }

    setLoading(true);
    try {
      const current = await queryStatus({
        data: { uf: uf.toUpperCase(), documentType },
      });
      setResult(current);
      setError("");
    } catch (requestError) {
      setResult(null);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Não foi possível consultar o monitor oficial.",
      );
    } finally {
      setLoading(false);
    }
  }, [documentType, queryStatus, uf]);

  useEffect(() => {
    void refresh();
    if (!uf || !isFederativeUnit(uf.toUpperCase())) return;
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => window.clearInterval(timer);
  }, [refresh, uf]);

  const currentStatus = overallStatus(result);
  const label = !uf
    ? "UF não selecionada"
    : loading && !result
      ? "Consultando SEFAZ…"
      : error || !result?.sourceAvailable
        ? "Disponibilidade não verificada"
        : currentStatus
          ? healthLabels[currentStatus]
          : "Disponibilidade não verificada";

  const serviceRows = result
    ? (Object.entries(result.services) as [
        ServiceKind,
        SefazStatusResponse["services"][ServiceKind],
      ][])
    : [];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={`h-auto min-h-9 gap-2 whitespace-normal text-left ${statusStyle(currentStatus)}`}
          aria-label={`Disponibilidade SEFAZ ${uf ?? "não selecionada"}: ${label}`}
        >
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotStyle(currentStatus)}`} />
          <span>
            <span className="block text-xs font-semibold">
              {uf ? `SEFAZ ${uf.toUpperCase()}` : "Monitor SEFAZ"}
            </span>
            <span className="block text-[10px]">{label}</span>
          </span>
          {result?.sourceAvailable &&
            result.latencyMs !== null &&
            result.latencyMs !== undefined && (
              <span className="shrink-0 text-[10px] tabular-nums">{result.latencyMs} ms</span>
            )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))]">
        <div className="space-y-3">
          <div>
            <h3 className="font-semibold">Disponibilidade SEFAZ · {uf?.toUpperCase() ?? "—"}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Autorizador: {result?.authorizer ?? "—"} · Contingência prevista:{" "}
              {result?.contingencyAuthorizer ?? "—"}
            </p>
          </div>

          {result && !result.sourceAvailable && (
            <p className="rounded-md border border-warning/30 bg-warning-soft p-3 text-xs text-warning">
              {result.sourceError}
            </p>
          )}

          {serviceRows.length > 0 ? (
            <dl className="space-y-2 text-sm">
              {serviceRows.map(([kind, service]) => (
                <div key={kind} className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">{serviceLabels[kind]}</dt>
                  <dd className="flex items-center gap-2 font-medium">
                    <span
                      className={`h-2 w-2 rounded-full ${dotStyle(service.status)}`}
                      aria-hidden="true"
                    />
                    {service.status ? healthLabels[service.status] : "Sem dado"}
                  </dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Autorização na SVC</dt>
                <dd className="font-medium">
                  {result?.contingencyStatus ? healthLabels[result.contingencyStatus] : "Sem dado"}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm text-warning">
              {error || result?.sourceError || "Selecione um estabelecimento com UF válida."}
            </p>
          )}

          {result?.recommendation.advice === "AGUARDAR_FILA" && (
            <p className="rounded-md border border-warning/30 bg-warning-soft p-3 text-xs text-warning">
              Instabilidade temporária: aguarde o retorno da SEFAZ de origem antes de emitir em
              contingência para evitar rejeição por duplicidade (204/539).
            </p>
          )}
          {result?.recommendation.advice === "NORMAL" && (
            <p className="rounded-md border border-primary/20 bg-success-soft p-3 text-xs text-primary">
              {result.recommendation.message}
            </p>
          )}
          {result?.recommendation.advice === "ATIVAR_CONTINGENCIA" && (
            <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {result.recommendation.message}
            </p>
          )}
          {result?.sourceAvailable && (
            <div className="space-y-1 text-xs text-muted-foreground">
              <p>
                {result.latencyMs === null
                  ? "Latência do monitor não medida."
                  : `Consulta ao monitor oficial: ${result.latencyMs} ms${result.cached ? " (cache)" : ""}.`}
              </p>
              <p>
                cStat não publicado por esta fonte
                {result.cStat === null ? "." : `: ${result.cStat}.`}
              </p>
              {result.officialLastVerification && (
                <p>Última verificação do portal: {result.officialLastVerification}</p>
              )}
            </div>
          )}
          <a
            className="inline-block text-xs text-primary underline underline-offset-4"
            href={
              result?.sourceUrl ??
              "https://www.nfe.fazenda.gov.br/portal/disponibilidade.aspx?versao=4.00"
            }
            target="_blank"
            rel="noreferrer"
          >
            Abrir monitor oficial da NF-e
          </a>
        </div>
      </PopoverContent>
    </Popover>
  );
}
