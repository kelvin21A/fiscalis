import { useEffect, useState } from "react";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Calculator, History, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { fiscalQuery } from "./fiscal-queries";
import {
  addEstablishment,
  addFiscalProfile,
  simulateExplicit,
  simulateSimples,
} from "./fiscal.functions";
import { lookupPublicCnpj, type PublicCnpjData } from "./cnpj-lookup";
import {
  establishmentSchema,
  profileFiscalSchema,
  simulationSchema,
  simplesSchema,
  states,
  regimeLabels,
} from "./fiscal-schemas";
import { formatCnpj, isValidCnpj } from "./cnpj";
import type { WorkspaceData } from "./queries";
import { CertificatePanel } from "./certificate-panel";
const money = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
function ValueInput({
  name,
  label,
  optional = false,
}: {
  name: string;
  label: string;
  optional?: boolean;
}) {
  return (
    <label>
      {label}
      <Input
        name={name}
        type="number"
        min="0"
        step="0.01"
        max="999999999999.99"
        required
        defaultValue={optional ? "0" : undefined}
      />
    </label>
  );
}
export function FiscalPanel({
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
  const { data } = useSuspenseQuery(fiscalQuery(tenantId));
  const queryClient = useQueryClient();
  const createEstablishment = useServerFn(addEstablishment);
  const saveProfile = useServerFn(addFiscalProfile);
  const calcSimples = useServerFn(simulateSimples);
  const calcExplicit = useServerFn(simulateExplicit);
  const lookupCnpj = useServerFn(lookupPublicCnpj);
  const [organizationId, setOrganizationId] = useState(initialCompanyId ?? "");
  const [establishmentId, setEstablishmentId] = useState(initialEstablishmentId ?? "");
  const [mode, setMode] = useState<"simples" | "explicit">("simples");
  const [dialog, setDialog] = useState<"establishment" | "profile" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resultId, setResultId] = useState("");
  const [factorR, setFactorR] = useState(false);
  const [establishmentName, setEstablishmentName] = useState("");
  const [establishmentCnpj, setEstablishmentCnpj] = useState("");
  const [establishmentStateCode, setEstablishmentStateCode] = useState("");
  const [establishmentMunicipalityCode, setEstablishmentMunicipalityCode] = useState("");
  const [publicCnpjData, setPublicCnpjData] = useState<PublicCnpjData | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  useEffect(() => {
    if (initialCompanyId) setOrganizationId(initialCompanyId);
    if (initialEstablishmentId) setEstablishmentId(initialEstablishmentId);
  }, [initialCompanyId, initialEstablishmentId]);
  const company = organizations.find((o) => o.id === organizationId) ?? organizations[0];
  const establishments = data.establishments.filter((e) => e.organization_id === company?.id);
  const establishment = establishments.find((e) => e.id === establishmentId) ?? establishments[0];
  const profiles = data.profiles.filter((p) => p.establishment_id === establishment?.id);
  const calculations = data.calculations.filter((c) => c.establishment_id === establishment?.id);
  const result = calculations.find((c) => c.id === resultId);
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["fiscal", tenantId] }),
      queryClient.invalidateQueries({ queryKey: ["workspace"] }),
    ]);
  };
  const scope = {
    tenantId,
    organizationId: company?.id ?? "",
    establishmentId: establishment?.id ?? "",
  };
  const openEstablishmentDialog = () => {
    setError("");
    setEstablishmentName("");
    setEstablishmentCnpj("");
    setEstablishmentStateCode("");
    setEstablishmentMunicipalityCode("");
    setPublicCnpjData(null);
    setDialog("establishment");
  };
  const runCnpjLookup = async () => {
    setError("");
    setLookupBusy(true);
    try {
      const result = await lookupCnpj({ data: { cnpj: establishmentCnpj } });
      setPublicCnpjData(result);
      setEstablishmentName(result.razao_social);
      setEstablishmentStateCode(result.uf);
      setEstablishmentMunicipalityCode(result.codigo_municipio);
      toast.success("Dados públicos encontrados. Confira antes de salvar.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível consultar os dados públicos.",
      );
    } finally {
      setLookupBusy(false);
    }
  };
  if (!company)
    return (
      <section className="data-section">
        <h2 className="text-base font-semibold">Nenhuma empresa cadastrada</h2>
        <p className="page-subtitle">
          Cadastre uma empresa com CNPJ para iniciar seu cadastro fiscal.
        </p>
      </section>
    );
  return (
    <>
      <section className="data-section">
        <div className="grid gap-4 sm:grid-cols-2 form-stack">
          <label>
            Empresa
            <select
              aria-label="Empresa fiscal"
              value={company.id}
              onChange={(e) => {
                setOrganizationId(e.target.value);
                setEstablishmentId("");
                setResultId("");
                setError("");
              }}
            >
              {organizations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.trade_name || o.legal_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Estabelecimento
            <select
              aria-label="Estabelecimento fiscal"
              value={establishment?.id ?? ""}
              onChange={(e) => {
                setEstablishmentId(e.target.value);
                setResultId("");
                setError("");
              }}
            >
              <option value="" disabled>
                Selecione um estabelecimento
              </option>
              {establishments.map((e) => (
                <option key={e.id} value={e.id}>
                  {formatCnpj(e.cnpj)} · {e.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          <Button variant="outline" size="sm" onClick={openEstablishmentDialog}>
            <Plus />
            Estabelecimento
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!establishment || !isValidCnpj(establishment.cnpj)}
            onClick={() => {
              setError("");
              setDialog("profile");
            }}
          >
            <Plus />
            Perfil fiscal por vigência
          </Button>
        </div>
        <div className="section-head mt-8">
          <h2 className="flex items-center gap-2">
            <Building2 size={16} />
            Perfis fiscais
          </h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Início da vigência</th>
                <th>Regime</th>
                <th>CNAE</th>
                <th>UF / Município IBGE</th>
                <th>Referência</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((p) => (
                <tr key={p.id}>
                  <td>{p.effective_from.split("-").reverse().join("/")}</td>
                  <td>{regimeLabels[p.regime as keyof typeof regimeLabels]}</td>
                  <td>{p.cnae}</td>
                  <td>
                    {p.state_code} / {p.municipality_code}
                  </td>
                  <td className="max-w-64 break-words">{p.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!profiles.length && (
          <p className="page-subtitle">
            Nenhum perfil fiscal cadastrado. Os cálculos exigem um perfil vigente na competência.
          </p>
        )}
      </section>
      {establishment && (
        <CertificatePanel
          tenantId={tenantId}
          organizationId={company.id}
          establishment={establishment}
        />
      )}
      <section className="data-section">
        <div className="section-head">
          <h2 className="flex items-center gap-2">
            <Calculator size={16} />
            Simulação tributária
          </h2>
        </div>
        <div className="flex flex-wrap gap-2 mb-5" role="group" aria-label="Modalidade de cálculo">
          <Button
            size="sm"
            variant={mode === "simples" ? "default" : "outline"}
            onClick={() => {
              setMode("simples");
              setError("");
            }}
          >
            Simples Nacional
          </Button>
          <Button
            size="sm"
            variant={mode === "explicit" ? "default" : "outline"}
            onClick={() => {
              setMode("explicit");
              setError("");
            }}
          >
            Parâmetros informados
          </Button>
        </div>
        <p className="text-sm text-muted-foreground mb-5">
          Simulação, não apuração oficial nem emissão de DAS. O CNPJ identifica o estabelecimento;
          regime e tratamento tributário exigem confirmação.
        </p>
        <form
          key={`${mode}-${establishment?.id}`}
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            setBusy(true);
            const f = new FormData(e.currentTarget);
            const text = (name: string) => String(f.get(name) ?? "");
            try {
              const id =
                mode === "simples"
                  ? await calcSimples({
                      data: simplesSchema.parse({
                        ...scope,
                        period: text("period"),
                        annex: text("annex"),
                        revenue: text("revenue"),
                        exclusions: text("exclusions"),
                        rbt12: text("rbt12"),
                        payroll12: text("payroll12") || "0",
                        factorR,
                        standardCase: f.get("standardCase") === "on",
                      }),
                    })
                  : await calcExplicit({
                      data: simulationSchema.parse({
                        ...scope,
                        period: text("period"),
                        tax: text("tax"),
                        revenue: text("revenue"),
                        exclusions: text("exclusions"),
                        reduction: text("reduction"),
                        rate: text("rate"),
                        credits: text("credits"),
                        source: text("source"),
                      }),
                    });
              await refresh();
              setResultId(id);
              toast.success("Simulação calculada e registrada.");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Não foi possível calcular.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label>
              Competência
              <Input
                name="period"
                type="month"
                required
                min={mode === "simples" ? "2018-01" : undefined}
                max={mode === "simples" ? "2026-12" : undefined}
              />
            </label>
            <ValueInput name="revenue" label="Receita da atividade no mês (R$)" />
            <ValueInput name="exclusions" label="Exclusões legais da receita (R$)" optional />
            {mode === "simples" ? (
              <>
                <label>
                  Anexo da atividade
                  <select name="annex" required>
                    <option value="I">I · Comércio</option>
                    <option value="II">II · Indústria</option>
                    <option value="III">III · Serviços</option>
                    <option value="IV">IV · Serviços, CPP fora do DAS</option>
                    <option value="V">V · Serviços</option>
                  </select>
                </label>
                <ValueInput name="rbt12" label="RBT12 consolidada da empresa (R$)" />
                {factorR && (
                  <ValueInput name="payroll12" label="Folha e encargos dos 12 meses (R$)" />
                )}
              </>
            ) : (
              <>
                <label>
                  Tributo
                  <Input name="tax" required minLength={2} maxLength={80} />
                </label>
                <label>
                  Redução da base (%)
                  <Input
                    name="reduction"
                    type="number"
                    min="0"
                    max="100"
                    step="0.0001"
                    required
                    defaultValue="0"
                  />
                </label>
                <label>
                  Alíquota (%)
                  <Input name="rate" type="number" min="0" max="100" step="0.0001" required />
                </label>
                <ValueInput name="credits" label="Créditos dedutíveis (R$)" optional />
              </>
            )}
          </div>
          {mode === "simples" ? (
            <>
              <label className="flex items-start gap-2">
                <Input
                  type="checkbox"
                  checked={factorR}
                  onChange={(e) => setFactorR(e.target.checked)}
                />
                Atividade sujeita ao Fator R (anexos III/V)
              </label>
              <label className="flex items-start gap-2">
                <input type="checkbox" name="standardCase" required />
                Confirmo: empresa com mais de 12 meses de atividade; receitas internas ordinárias
                por competência; sem ST, monofásicos, exportação, retenção de ISS, benefícios ou
                sublimite excedido neste ano ou no anterior. RBT12 inclui matriz e filiais.
              </label>
              <p className="text-xs text-muted-foreground">
                Escopo: RBT12 até R$ 3.600.000, competências de 2018 a 2026. Uma atividade/anexo por
                simulação; não representa o DAS total. Anexo IV não inclui CPP. Casos especiais e
                início de atividade não são apurados aqui.
              </p>
            </>
          ) : (
            <label>
              Fundamento legal e vigência dos parâmetros
              <Input name="source" required minLength={3} maxLength={500} />
            </label>
          )}
          {!dialog && error && (
            <p role="alert" className="text-sm text-destructive break-words">
              {error}
            </p>
          )}
          <Button
            type="submit"
            className="self-start"
            disabled={
              busy || !establishment || !isValidCnpj(establishment.cnpj) || !profiles.length
            }
          >
            <Calculator />
            {busy ? "Calculando…" : "Calcular e registrar"}
          </Button>
        </form>
        {result && (
          <div className="mt-8 border-t border-border pt-6" role="status">
            <h3 className="font-semibold mb-4">Memória de cálculo · {result.tax_name}</h3>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Competência</dt>
                <dd>{result.period.slice(0, 7)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Receita − exclusões</dt>
                <dd>
                  {money(result.revenue)} − {money(result.exclusions)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Base de cálculo</dt>
                <dd>{money(result.calculation_base)}</dd>
              </div>
              {result.calculation_kind === "simples" ? (
                <>
                  <div>
                    <dt className="text-muted-foreground">Anexo / faixa</dt>
                    <dd>
                      {result.annex} / {result.bracket}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">RBT12 / alíquota nominal</dt>
                    <dd>
                      {money(result.rbt12 ?? 0)} / {result.nominal_percent}%
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Parcela a deduzir</dt>
                    <dd>{money(result.deduction ?? 0)}</dd>
                  </div>
                  {result.factor_r_applied && (
                    <div>
                      <dt className="text-muted-foreground">Fator R</dt>
                      <dd>
                        {(((result.payroll12 ?? 0) / (result.rbt12 ?? 1)) * 100).toLocaleString(
                          "pt-BR",
                          { maximumFractionDigits: 6 },
                        )}
                        %
                      </dd>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <dt className="text-muted-foreground">Redução da base</dt>
                    <dd>{result.reduction_percent}%</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Imposto bruto / créditos</dt>
                    <dd>
                      {money(result.gross_tax)} / {money(result.credits)}
                    </dd>
                  </div>
                </>
              )}
              <div>
                <dt className="text-muted-foreground">
                  {result.calculation_kind === "simples"
                    ? "Alíquota efetiva (exibição arredondada)"
                    : "Alíquota informada"}
                </dt>
                <dd>{result.rate_percent}%</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Valor simulado</dt>
                <dd className="text-xl font-semibold text-primary">{money(result.amount_due)}</dd>
              </div>
            </dl>
            <p className="text-xs text-muted-foreground mt-4 break-words">
              {result.calculation_kind === "simples"
                ? "Alíquota efetiva = (RBT12 × alíquota nominal − parcela a deduzir) ÷ RBT12. Valor = base × alíquota efetiva sem arredondamento intermediário."
                : "Base = (receita − exclusões) × (1 − redução / 100). Valor = máximo de (base × alíquota / 100 − créditos) e zero. Base e imposto bruto arredondados para centavos."}
            </p>
            <p className="text-xs text-muted-foreground mt-2 break-words">
              {result.source} · {result.engine_version}
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Perfil preservado:{" "}
              {String((result.profile_snapshot as Record<string, unknown>)["regime"] ?? "")} · CNPJ{" "}
              {formatCnpj(
                String((result.profile_snapshot as Record<string, unknown>)["cnpj"] ?? ""),
              )}
            </p>
          </div>
        )}
      </section>
      <section className="data-section">
        <div className="section-head">
          <h2 className="flex items-center gap-2">
            <History size={16} />
            Histórico de simulações
          </h2>
          <span className="text-xs text-muted-foreground">Últimos 50 registros do ambiente</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Competência</th>
                <th>Tributo</th>
                <th>Base</th>
                <th>Valor simulado</th>
                <th>Memória</th>
              </tr>
            </thead>
            <tbody>
              {calculations.map((c) => (
                <tr key={c.id}>
                  <td>{c.period.slice(0, 7)}</td>
                  <td>
                    {c.tax_name}
                    {c.annex ? ` · ${c.annex}` : ""}
                  </td>
                  <td>{money(c.calculation_base)}</td>
                  <td>{money(c.amount_due)}</td>
                  <td>
                    <Button variant="ghost" size="sm" onClick={() => setResultId(c.id)}>
                      Consultar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!calculations.length && (
            <p className="page-subtitle">Nenhuma simulação registrada neste estabelecimento.</p>
          )}
        </div>
      </section>
      <Dialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDialog(null);
            setError("");
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {dialog === "establishment" ? "Novo estabelecimento" : "Novo perfil fiscal"}
            </DialogTitle>
            <DialogDescription>
              {dialog === "establishment"
                ? company.legal_name
                : `${formatCnpj(establishment?.cnpj ?? "")} · ${establishment?.name ?? ""}`}
            </DialogDescription>
          </DialogHeader>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setError("");
              setBusy(true);
              const f = new FormData(e.currentTarget);
              const text = (key: string) => String(f.get(key) ?? "");
              try {
                if (dialog === "establishment") {
                  const saved = await createEstablishment({
                    data: establishmentSchema.parse({
                      ...scope,
                      name: text("name"),
                      cnpj: text("cnpj"),
                      stateCode: text("stateCode") || undefined,
                      municipalityCode: text("municipalityCode") || undefined,
                    }),
                  });
                  setEstablishmentId(saved.id);
                } else
                  await saveProfile({
                    data: profileFiscalSchema.parse({
                      ...scope,
                      regime: text("regime"),
                      cnae: text("cnae"),
                      stateCode: text("state"),
                      municipalityCode: text("municipality"),
                      effectiveFrom: text("effectiveFrom"),
                      source: text("source"),
                    }),
                  });
                await refresh();
                setDialog(null);
                toast.success("Cadastro fiscal salvo.");
              } catch (err) {
                setError(err instanceof Error ? err.message : "Não foi possível salvar.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {dialog === "establishment" ? (
              <>
                <label>
                  CNPJ
                  <Input
                    name="cnpj"
                    required
                    maxLength={18}
                    value={establishmentCnpj}
                    onChange={(event) => {
                      setEstablishmentCnpj(event.target.value);
                      setPublicCnpjData(null);
                    }}
                  />
                </label>
                <Button
                  type="button"
                  variant="outline"
                  disabled={lookupBusy || !isValidCnpj(establishmentCnpj)}
                  onClick={() => void runCnpjLookup()}
                >
                  {lookupBusy ? "Consultando…" : "Consultar Dados na Receita"}
                </Button>
                <label>
                  Nome do estabelecimento
                  <Input
                    name="name"
                    required
                    minLength={2}
                    maxLength={200}
                    value={establishmentName}
                    onChange={(event) => setEstablishmentName(event.target.value)}
                  />
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <label>
                    UF
                    <input
                      name="stateCode"
                      maxLength={2}
                      value={establishmentStateCode}
                      onChange={(event) =>
                        setEstablishmentStateCode(event.target.value.toUpperCase())
                      }
                    />
                  </label>
                  <label>
                    Município (IBGE)
                    <Input
                      name="municipalityCode"
                      inputMode="numeric"
                      maxLength={7}
                      value={establishmentMunicipalityCode}
                      onChange={(event) => setEstablishmentMunicipalityCode(event.target.value)}
                    />
                  </label>
                </div>
                {publicCnpjData && (
                  <div className="rounded-md border border-border bg-muted p-3 text-xs text-muted-foreground">
                    <p className="font-medium text-foreground">
                      {publicCnpjData.razao_social}
                      {publicCnpjData.nome_fantasia ? ` · ${publicCnpjData.nome_fantasia}` : ""}
                    </p>
                    <p>
                      {publicCnpjData.logradouro} {publicCnpjData.numero}
                      {publicCnpjData.complemento ? ` · ${publicCnpjData.complemento}` : ""},{" "}
                      {publicCnpjData.bairro}
                    </p>
                    <p>
                      {publicCnpjData.municipio}/{publicCnpjData.uf} · CEP {publicCnpjData.cep} ·
                      CNAE {publicCnpjData.cnae_fiscal}
                    </p>
                    <p className="mt-1">
                      Dados públicos para conferência; revise antes de salvar. O CNAE não é aplicado
                      automaticamente ao perfil tributário.
                    </p>
                  </div>
                )}
              </>
            ) : (
              <>
                <label>
                  Regime tributário
                  <select name="regime">
                    {Object.entries(regimeLabels).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  CNAE principal
                  <Input
                    name="cnae"
                    inputMode="numeric"
                    pattern="[0-9]{7}"
                    maxLength={7}
                    required
                  />
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <label>
                    UF
                    <select name="state" required>
                      <option value="">Selecione</option>
                      {states.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Município (IBGE)
                    <Input
                      name="municipality"
                      inputMode="numeric"
                      pattern="[0-9]{7}"
                      maxLength={7}
                      required
                    />
                  </label>
                </div>
                <label>
                  Início da vigência
                  <Input name="effectiveFrom" type="date" required />
                </label>
                <label>
                  Fonte de confirmação do cadastro
                  <Input name="source" required minLength={3} maxLength={500} />
                </label>
              </>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive break-words">
                {error}
              </p>
            )}
            <Button disabled={busy} type="submit">
              {busy ? "Salvando…" : "Salvar cadastro fiscal"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
