import { useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  LayoutDashboard,
  Building2,
  FileText,
  Package,
  FlaskConical,
  Activity,
  Settings2,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  Plus,
  ArrowUpRight,
  Menu,
  X,
  ScanLine,
  Clock3,
  CircleHelp,
  LogOut,
  FolderOpen,
  Layers3,
  CheckCircle2,
} from "lucide-react";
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
import { supabase } from "@/integrations/supabase/client";
import { createOrganization, createWorkspace } from "./workspace.functions";
import { workspaceQuery, emptyWorkspace, type WorkspaceData } from "./queries";
import { ProfileForm } from "./profile-form";
import { FiscalPanel } from "./fiscal-panel";
import { DocumentsPanel } from "./documents-panel";
import { DocumentDetailPanel } from "./document-detail-panel";
import { SefazStatusBadge } from "./sefaz-status-badge";
import { ToolsPanel, type ToolView } from "./tools-panel";
import { CompaniesHub } from "./companies-hub";
import { lookupPublicCnpj, type PublicCnpjData } from "./cnpj-lookup";
import { updateMainEstablishmentLocation } from "./workspace.functions";
import { organizationSchema } from "./schemas";
import { isValidCnpj, normalizeCnpj } from "./cnpj";

interface CompanyDraft {
  legalName: string;
  tradeName: string;
  cnpj: string;
  stateCode: string;
  municipality: string;
  municipalityCode: string;
  cnae: string;
}

const emptyCompanyDraft: CompanyDraft = {
  legalName: "",
  tradeName: "",
  cnpj: "",
  stateCode: "",
  municipality: "",
  municipalityCode: "",
  cnae: "",
};

export type WorkspaceSection =
  "overview" | "companies" | "documents" | "catalog" | "settings" | "fiscal" | "tools";
const navigation = [
  { title: "Visão geral", icon: LayoutDashboard, to: "/dashboard", section: "overview" },
  { title: "Empresas & Filiais", icon: Building2, to: "/companies", section: "companies" },
  { title: "Documentos fiscais", icon: FileText, to: "/documents", section: "documents" },
  { title: "Apuração tributária", icon: FlaskConical, to: "/fiscal", section: "fiscal" },
  { title: "Ferramentas fiscais", icon: Activity, to: "/tools", section: "tools" },
  { title: "Configurações", icon: Settings2, to: "/settings", section: "settings" },
] as const;
const titles: Record<WorkspaceSection, string> = {
  overview: "Visão geral",
  companies: "Empresas & Filiais",
  documents: "Documentos fiscais",
  catalog: "Produtos e serviços",
  settings: "Configurações",
  fiscal: "Apuração tributária",
  tools: "Central de ferramentas",
};
const toolTitles: Record<ToolView, string> = {
  hub: "Central de ferramentas",
  sefaz: "Monitor SEFAZ",
  ncm: "Pesquisa de NCM",
  cnpj: "Consulta pública de CNPJ",
};
const toolSubtitles: Record<ToolView, string> = {
  hub: "Acesse os recursos fiscais em um fluxo conectado, sem perder o contexto da empresa.",
  sefaz: "Acompanhe o autorizador da filial e a disponibilidade oficial nas 27 UFs.",
  ncm: "Pesquise famílias de NCM e identifique pontos de conferência tributária.",
  cnpj: "Consulte dados públicos e compare com o estabelecimento selecionado.",
};
export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <ScanLine />
      </span>
      <span>
        Fiscalis<span className="brand-period">.</span>
      </span>
    </div>
  );
}
export function PrivateWorkspace({
  section,
  tenantId,
  companyId,
  establishmentId,
  tool = "hub",
  ncmTerm = "",
  documentId,
}: {
  section: WorkspaceSection;
  tenantId: string | null;
  companyId?: string | undefined;
  establishmentId?: string | undefined;
  tool?: ToolView;
  ncmTerm?: string;
  documentId?: string | undefined;
}) {
  const { data } = useSuspenseQuery(workspaceQuery(tenantId));
  return (
    <WorkspaceView
      data={data}
      section={section}
      signedIn
      companyId={companyId}
      establishmentId={establishmentId}
      tool={tool}
      ncmTerm={ncmTerm}
      documentId={documentId}
    />
  );
}
export function PublicWorkspace() {
  return <WorkspaceView data={emptyWorkspace} section="overview" signedIn={false} />;
}
function Empty({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="empty-state">
      <FolderOpen size={27} strokeWidth={1.3} />
      <h3>{title}</h3>
      <p>{detail}</p>
    </div>
  );
}
const formatDate = (date: string) =>
  new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(
    new Date(date),
  );
export function WorkspaceView({
  data,
  section,
  signedIn,
  companyId,
  establishmentId,
  tool = "hub",
  ncmTerm = "",
  documentId,
}: {
  data: WorkspaceData;
  section: WorkspaceSection;
  signedIn: boolean;
  companyId?: string | undefined;
  establishmentId?: string | undefined;
  tool?: ToolView;
  ncmTerm?: string;
  documentId?: string | undefined;
}) {
  const [mobile, setMobile] = useState(false);
  const [dialog, setDialog] = useState<"workspace" | "company" | "help" | null>(null);
  const [busy, setBusy] = useState(false);
  const [companyDraft, setCompanyDraft] = useState<CompanyDraft>(emptyCompanyDraft);
  const [companyLookup, setCompanyLookup] = useState<PublicCnpjData | null>(null);
  const [companyLookupBusy, setCompanyLookupBusy] = useState(false);
  const [companyLookupError, setCompanyLookupError] = useState("");
  const [companyLookupCnpj, setCompanyLookupCnpj] = useState("");
  const companyLookupRequestId = useRef(0);
  const companyLookupRequestCnpj = useRef<string | null>(null);
  const companyAttemptedCnpj = useRef<string | null>(null);
  const currentCompanyCnpj = useRef("");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addWorkspace = useServerFn(createWorkspace);
  const addCompany = useServerFn(createOrganization);
  const lookupCompanyCnpj = useServerFn(lookupPublicCnpj);
  const saveMainLocation = useServerFn(updateMainEstablishmentLocation);
  const selected = data.selected;
  const currentTitle =
    section === "tools"
      ? toolTitles[tool]
      : section === "documents" && documentId
        ? "Análise do documento"
        : titles[section];
  const statusOrganization =
    data.organizations.find((organization) => organization.id === companyId) ??
    data.organizations[0];
  const statusEstablishment =
    statusOrganization?.establishments.find(
      (establishment) => establishment.id === establishmentId,
    ) ?? statusOrganization?.establishments[0];
  const action = () => {
    if (!signedIn) {
      void navigate({ to: "/auth" });
      return;
    }
    if (selected) {
      setCompanyDraft(emptyCompanyDraft);
      setCompanyLookup(null);
      setCompanyLookupError("");
      setCompanyLookupCnpj("");
      companyLookupRequestId.current++;
      companyLookupRequestCnpj.current = null;
      companyAttemptedCnpj.current = null;
      currentCompanyCnpj.current = "";
      setDialog("company");
      return;
    }
    setDialog("workspace");
  };
  const runCompanyCnpjLookup = async (input = companyDraft.cnpj, force = false) => {
    const cnpj = normalizeCnpj(input);
    if (!isValidCnpj(cnpj)) {
      setCompanyLookupError("Informe um CNPJ válido para consultar os dados públicos.");
      return;
    }
    if (!force && companyAttemptedCnpj.current === cnpj) return;
    if (companyLookupRequestCnpj.current === cnpj) return;

    const requestId = ++companyLookupRequestId.current;
    companyLookupRequestCnpj.current = cnpj;
    companyAttemptedCnpj.current = cnpj;
    setCompanyLookupError("");
    setCompanyLookupBusy(true);
    try {
      const result = await lookupCompanyCnpj({ data: { cnpj } });
      if (requestId !== companyLookupRequestId.current || currentCompanyCnpj.current !== cnpj) {
        return;
      }
      setCompanyLookupCnpj(cnpj);
      setCompanyLookup(result);
      setCompanyDraft((current) => ({
        ...current,
        legalName: result.razao_social,
        tradeName: result.nome_fantasia,
        stateCode: result.uf,
        municipality: result.municipio,
        municipalityCode: result.codigo_municipio,
        cnae: result.cnae_fiscal,
      }));
    } catch (error) {
      if (requestId === companyLookupRequestId.current) {
        setCompanyLookupError(
          error instanceof Error ? error.message : "Não foi possível consultar o CNPJ.",
        );
      }
    } finally {
      if (requestId === companyLookupRequestId.current) {
        companyLookupRequestCnpj.current = null;
        setCompanyLookupBusy(false);
      }
    }
  };
  const onSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };
  const documentsTable = (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Documento</th>
            <th>Tipo</th>
            <th>Situação</th>
            <th>Adicionado em</th>
          </tr>
        </thead>
        <tbody>
          {data.documents.map((d) => (
            <tr key={d.id}>
              <td>{d.original_filename}</td>
              <td>{d.document_type.toUpperCase()}</td>
              <td>
                {
                  (
                    {
                      uploaded: "Armazenado",
                      queued: "Na fila",
                      processing: "Processando",
                      completed: "Concluído",
                      failed: "Falhou",
                    } as Record<string, string>
                  )[d.status]
                }
              </td>
              <td>{formatDate(d.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {data.documents.length === 0 && (
        <Empty
          title="Nenhum documento por aqui"
          detail="Os documentos deste ambiente aparecerão aqui."
        />
      )}
    </div>
  );
  return (
    <div className="app-shell">
      <aside className={`app-sidebar ${mobile ? "mobile-open" : ""}`}>
        <div className="flex items-center justify-between">
          <Brand />
          <Button
            size="icon"
            variant="ghost"
            className="mobile-menu"
            aria-label="Fechar menu"
            onClick={() => setMobile(false)}
          >
            <X />
          </Button>
        </div>
        {data.workspaces.length > 0 ? (
          <select
            className="workspace-switch"
            aria-label="Ambiente de trabalho"
            value={selected?.id ?? ""}
            onChange={(e) => {
              void navigate({ to: "/dashboard", search: { workspace: e.target.value } });
              setMobile(false);
            }}
          >
            {data.workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        ) : (
          <Button
            variant="ghost"
            className="workspace-switch justify-between"
            onClick={() => (signedIn ? setDialog("workspace") : void navigate({ to: "/auth" }))}
          >
            <span className="flex items-center gap-2">
              <Building2 size={16} />
              Seu ambiente de trabalho
            </span>
            <ChevronDown size={14} />
          </Button>
        )}
        <div className="nav-label">Workspace</div>
        <nav className="flex flex-col" aria-label="Navegação principal">
          {navigation.map((n) => {
            const content = (
              <>
                <n.icon />
                {n.title}
              </>
            );
            const className = `nav-item ${section === n.section ? "active" : ""}`;
            if (n.section === "fiscal") {
              return (
                <Button key={n.section} variant="ghost" asChild className={className}>
                  <Link
                    to="/fiscal"
                    search={{
                      workspace: selected?.id,
                      company: companyId,
                      establishment: establishmentId,
                    }}
                    onClick={() => setMobile(false)}
                  >
                    {content}
                  </Link>
                </Button>
              );
            }
            if (n.section === "companies") {
              return (
                <Button key={n.section} variant="ghost" asChild className={className}>
                  <Link
                    to="/companies"
                    search={{
                      workspace: selected?.id,
                      company: companyId,
                      establishment: establishmentId,
                    }}
                    onClick={() => setMobile(false)}
                  >
                    {content}
                  </Link>
                </Button>
              );
            }
            if (n.section === "documents") {
              return (
                <Button key={n.section} variant="ghost" asChild className={className}>
                  <Link
                    to="/documents"
                    search={{
                      workspace: selected?.id,
                      company: companyId,
                      establishment: establishmentId,
                    }}
                    onClick={() => setMobile(false)}
                  >
                    {content}
                  </Link>
                </Button>
              );
            }
            if (n.section === "overview") {
              return (
                <Button key={n.section} variant="ghost" asChild className={className}>
                  <Link
                    to="/dashboard"
                    search={{
                      workspace: selected?.id,
                      company: companyId,
                      establishment: establishmentId,
                    }}
                    onClick={() => setMobile(false)}
                  >
                    {content}
                  </Link>
                </Button>
              );
            }
            if (n.section === "tools") {
              return (
                <Button key={n.section} variant="ghost" asChild className={className}>
                  <Link
                    to="/tools"
                    search={{
                      workspace: selected?.id,
                      company: companyId,
                      establishment: establishmentId,
                    }}
                    onClick={() => setMobile(false)}
                  >
                    {content}
                  </Link>
                </Button>
              );
            }
            return (
              <Button key={n.section} variant="ghost" asChild className={className}>
                <Link
                  to={n.to}
                  search={{ workspace: selected?.id }}
                  onClick={() => setMobile(false)}
                >
                  {content}
                </Link>
              </Button>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <Button variant="ghost" className="nav-item" onClick={() => setDialog("help")}>
            <CircleHelp />
            Central de ajuda
            <ArrowUpRight className="ml-auto" />
          </Button>
          <div className="sidebar-note">
            <ShieldCheck size={14} />
            Seus dados, em ambiente privado
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="app-topbar">
          <div className="flex items-center gap-3">
            <Button
              className="mobile-menu"
              variant="ghost"
              size="icon"
              aria-label="Abrir menu"
              onClick={() => setMobile(true)}
            >
              <Menu />
            </Button>
            <div className="topbar-path">
              <span>Workspace</span>
              <ChevronRight size={12} />
              <strong>{currentTitle}</strong>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="live-label hidden sm:inline-flex">Ambiente privado</span>
            {signedIn ? (
              <>
                <Button asChild variant="ghost" size="icon" className="account-avatar">
                  <Link
                    to="/settings"
                    search={{ workspace: selected?.id }}
                    aria-label="Meu perfil"
                    title={data.displayName || data.userEmail}
                  >
                    {(data.displayName || data.userEmail).slice(0, 2).toUpperCase() || "EU"}
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  title="Sair da conta"
                  aria-label="Sair da conta"
                  onClick={() => void onSignOut()}
                >
                  <LogOut />
                </Button>
              </>
            ) : (
              <Button asChild variant="outline" size="sm">
                <Link to="/auth">
                  Entrar <ArrowUpRight />
                </Link>
              </Button>
            )}
          </div>
        </header>
        <main className="main-content">
          <div className="heading-row">
            <div>
              <div className="text-[10px] text-muted-foreground mb-2">SEU PAINEL FISCAL</div>
              <h1 className="page-title">{currentTitle}</h1>
              <p className="page-subtitle">
                {section === "overview"
                  ? "Uma visão unificada das suas empresas e documentos fiscais."
                  : section === "companies"
                    ? "Gerencie empresas, filiais, perfis fiscais e certificados A1."
                    : section === "documents"
                      ? "Acompanhe os documentos fiscais das suas empresas."
                      : section === "catalog"
                        ? "Cadastros de produtos e serviços das suas empresas."
                        : section === "fiscal"
                          ? "Simule tributos e consulte perfis fiscais e memórias de cálculo."
                          : section === "tools"
                            ? toolSubtitles[tool]
                            : "Gerencie perfil, ambientes e histórico de auditoria."}
              </p>
            </div>
            {["overview", "companies", "settings"].includes(section) && (
              <Button onClick={section === "settings" ? () => setDialog("workspace") : action}>
                <Plus />
                {section === "settings" || (signedIn && !selected)
                  ? "Novo ambiente"
                  : "Nova empresa"}
              </Button>
            )}
          </div>
          {section === "overview" && (
            <>
              {!selected && (
                <div className="welcome-band">
                  <div className="flex items-center gap-3">
                    <span className="metric-icon">
                      <Layers3 size={19} />
                    </span>
                    <div>
                      <h2>Um novo começo para a sua gestão fiscal</h2>
                      <p>
                        {signedIn
                          ? "Seu primeiro ambiente de trabalho está a um passo."
                          : "Seu próximo ambiente de trabalho começa aqui."}
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={action}>
                    {signedIn ? "Criar ambiente" : "Começar agora"}
                    <ArrowUpRight />
                  </Button>
                </div>
              )}
              {selected && (
                <div className="flex items-center justify-between mt-7 mb-5">
                  <span className="text-xs text-muted-foreground">{selected.name}</span>
                  <span className="live-label">
                    {selected.kind === "accounting_office"
                      ? "Escritório contábil"
                      : "Empresa independente"}
                  </span>
                </div>
              )}
              {selected && statusEstablishment && (
                <section className="data-section mt-5">
                  <div className="section-head">
                    <div>
                      <h2>Disponibilidade SEFAZ</h2>
                      <p>
                        {statusEstablishment.name} · UF{" "}
                        {statusEstablishment.state_code ?? "não informada"}
                      </p>
                    </div>
                    <SefazStatusBadge uf={statusEstablishment.state_code} />
                  </div>
                </section>
              )}
              <div className="metric-grid">
                {[
                  {
                    label: "Empresas cadastradas",
                    value: data.organizations.length,
                    detail: `${data.establishmentCount} estabelecimentos vinculados`,
                    icon: Building2,
                    tone: "",
                  },
                  {
                    label: "Documentos recentes",
                    value: data.documents.length,
                    detail: "Últimos documentos armazenados",
                    icon: FileText,
                    tone: "info",
                  },
                  {
                    label: "Tarefas em andamento",
                    value: data.tasks.filter((t) => ["running", "pending"].includes(t.status))
                      .length,
                    detail: "Na fila ou em processamento",
                    icon: Clock3,
                    tone: "warning",
                  },
                  {
                    label: "Produtos e serviços",
                    value: data.productCount + data.serviceCount,
                    detail: `${data.productCount} produtos · ${data.serviceCount} serviços`,
                    icon: Package,
                    tone: "neutral",
                  },
                ].map((m) => (
                  <div className="metric" key={m.label}>
                    <div className="metric-label">
                      {m.label}
                      <span className={`metric-icon ${m.tone}`}>
                        <m.icon size={16} />
                      </span>
                    </div>
                    <div className="metric-value">{m.value.toLocaleString("pt-BR")}</div>
                    <div className="metric-detail">{m.detail}</div>
                  </div>
                ))}
              </div>
              <div className="overview-grid">
                <section>
                  <div className="section-head">
                    <div>
                      <h2>Movimentação de documentos</h2>
                      <p>Documentos recebidos nos últimos 7 dias</p>
                    </div>
                    <span className="text-[10px] text-muted-foreground">Últimos 7 dias</span>
                  </div>
                  <div className="chart">
                    <div className="chart-axis">
                      <span>4</span>
                      <span>3</span>
                      <span>2</span>
                      <span>1</span>
                      <span>0</span>
                    </div>
                    <div className="chart-surface">
                      <div className="chart-empty">
                        {data.documents.length
                          ? `${data.documents.length} documentos recentes`
                          : "Sem movimentações neste período"}
                      </div>
                      {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((day) => (
                        <span className="chart-day" key={day}>
                          {day}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-[10px] text-muted-foreground flex items-center gap-2">
                    <span className="legend-dot" />
                    Documentos fiscais
                  </div>
                </section>
                <section>
                  <div className="section-head">
                    <div>
                      <h2>Situação dos documentos</h2>
                      <p>Últimos documentos do ambiente</p>
                    </div>
                  </div>
                  <div className="document-status">
                    <div className="status-ring">
                      <strong>{data.documents.length}</strong>
                      <span>documentos</span>
                    </div>
                    <div className="status-legend">
                      <div>
                        <span className="legend-dot" />
                        Concluídos
                        <b>{data.documents.filter((d) => d.status === "completed").length}</b>
                      </div>
                      <div>
                        <span className="legend-dot info" />
                        Armazenados
                        <b>{data.documents.filter((d) => d.status === "uploaded").length}</b>
                      </div>
                      <div>
                        <span className="legend-dot warning" />
                        Outros
                        <b>
                          {
                            data.documents.filter(
                              (d) => !["uploaded", "completed"].includes(d.status),
                            ).length
                          }
                        </b>
                      </div>
                    </div>
                  </div>
                  <div className="status-footer">
                    <ShieldCheck size={13} />
                    Documentos acessíveis somente a usuários autorizados
                  </div>
                </section>
              </div>
              <section className="data-section">
                <div className="section-head">
                  <div>
                    <h2>Documentos recentes</h2>
                    <p>As últimas entradas no seu ambiente</p>
                  </div>
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/documents" search={{ workspace: selected?.id }}>
                      Ver todos
                      <ArrowUpRight />
                    </Link>
                  </Button>
                </div>
                {documentsTable}
              </section>
              <div className="overview-grid">
                <section>
                  <div className="section-head">
                    <h2>Empresas do ambiente</h2>
                    <Button variant="ghost" size="sm" onClick={action}>
                      <Plus />
                      Adicionar
                    </Button>
                  </div>
                  {data.organizations.length ? (
                    data.organizations.slice(0, 3).map((o) => (
                      <div
                        key={o.id}
                        className="flex items-center gap-3 py-3 border-b border-border"
                      >
                        <span className="metric-icon">
                          <Building2 size={16} />
                        </span>
                        <span className="text-xs">{o.trade_name || o.legal_name}</span>
                        <span className="live-label ml-auto">Ativa</span>
                      </div>
                    ))
                  ) : (
                    <Empty
                      title="Sua primeira empresa começa aqui"
                      detail="Cadastre uma empresa para organizar seus dados."
                    />
                  )}
                </section>
                <section>
                  <div className="section-head">
                    <h2>Atividade recente</h2>
                    <Activity size={15} className="text-muted-foreground" />
                  </div>
                  {data.audit.length ? (
                    data.audit.slice(0, 3).map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center gap-3 py-3 border-b border-border"
                      >
                        <CheckCircle2 size={15} className="text-primary" />
                        <div className="text-xs">
                          {a.entity_type === "workspace"
                            ? "Ambiente criado"
                            : "Empresa " + (a.action === "insert" ? "cadastrada" : "atualizada")}
                          <div className="text-[10px] text-muted-foreground mt-1">
                            {formatDate(a.created_at)}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <Empty
                      title="Nenhuma atividade registrada"
                      detail="As ações do ambiente serão exibidas aqui."
                    />
                  )}
                </section>
              </div>
            </>
          )}
          {section === "companies" &&
            (selected ? (
              <CompaniesHub tenantId={selected.id} organizations={data.organizations} />
            ) : (
              <Empty
                title="Nenhum ambiente selecionado"
                detail="Crie um ambiente para cadastrar e organizar empresas e filiais."
              />
            ))}
          {section === "fiscal" &&
            (selected ? (
              <FiscalPanel
                tenantId={selected.id}
                organizations={data.organizations}
                initialCompanyId={companyId}
                initialEstablishmentId={establishmentId}
              />
            ) : (
              <Empty
                title="Nenhum ambiente selecionado"
                detail="Crie um ambiente e cadastre sua primeira empresa."
              />
            ))}
          {section === "documents" &&
            (selected ? (
              documentId ? (
                <DocumentDetailPanel tenantId={selected.id} documentId={documentId} />
              ) : (
                <>
                  <DocumentsPanel
                    tenantId={selected.id}
                    organizations={data.organizations}
                    initialCompanyId={companyId}
                    initialEstablishmentId={establishmentId}
                  />
                  <section className="data-section">{documentsTable}</section>
                </>
              )
            ) : (
              <Empty
                title="Nenhum ambiente selecionado"
                detail="Crie um ambiente e cadastre sua primeira empresa."
              />
            ))}
          {section === "tools" &&
            (selected ? (
              <ToolsPanel
                tenantId={selected.id}
                organizations={data.organizations}
                initialCompanyId={companyId}
                initialEstablishmentId={establishmentId}
                view={tool}
                ncmTerm={ncmTerm}
              />
            ) : (
              <Empty
                title="Nenhum ambiente selecionado"
                detail="Crie um ambiente e cadastre uma empresa para acessar as ferramentas fiscais."
              />
            ))}
          {section === "catalog" && (
            <section className="data-section">
              <div className="metric-grid">
                <div className="metric">
                  <Package className="text-primary mb-3" />
                  <h2 className="text-sm font-semibold">Produtos</h2>
                  <div className="metric-value">{data.productCount}</div>
                  <p className="page-subtitle">
                    Descrição, código interno, GTIN, NCM, CEST e unidade.
                  </p>
                </div>
                <div className="metric">
                  <Layers3 className="text-info mb-3" />
                  <h2 className="text-sm font-semibold">Serviços</h2>
                  <div className="metric-value">{data.serviceCount}</div>
                  <p className="page-subtitle">
                    Descrição, código interno, NBS e município de referência.
                  </p>
                </div>
              </div>
              <p className="page-subtitle mt-6">
                Cadastro e saneamento fiscal serão disponibilizados em uma próxima etapa. Nenhuma
                classificação é preenchida automaticamente.
              </p>
            </section>
          )}
          {section === "settings" && (
            <>
              <ProfileForm displayName={data.displayName} email={data.userEmail} />
              <section className="data-section">
                <div className="section-head">
                  <h2>Meus ambientes</h2>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Ambiente</th>
                        <th>Modelo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.workspaces.map((w) => (
                        <tr key={w.id}>
                          <td>{w.name}</td>
                          <td>
                            {w.kind === "accounting_office"
                              ? "Escritório contábil"
                              : "Empresa independente"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!data.workspaces.length && (
                    <Empty
                      title="Crie seu primeiro ambiente"
                      detail="Um ambiente pode reunir várias empresas e estabelecimentos."
                    />
                  )}
                </div>
              </section>
              <section className="data-section">
                <div className="section-head">
                  <h2>Histórico de auditoria</h2>
                  <Activity size={16} className="text-muted-foreground" />
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Registro</th>
                        <th>Ação</th>
                        <th>Data</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.audit.map((entry) => (
                        <tr key={entry.id}>
                          <td>
                            {entry.entity_type === "workspace"
                              ? "Ambiente"
                              : entry.entity_type === "organization"
                                ? "Empresa"
                                : entry.entity_type}
                          </td>
                          <td>
                            {entry.action === "insert" || entry.action === "created"
                              ? "Criação"
                              : "Atualização"}
                          </td>
                          <td>{formatDate(entry.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!data.audit.length && (
                    <Empty
                      title="Nenhuma ação registrada"
                      detail="O histórico de auditoria deste ambiente aparecerá aqui."
                    />
                  )}
                </div>
                <div className="section-head mt-8">
                  <h3>Tarefas de processamento</h3>
                </div>
                {data.tasks.length ? (
                  data.tasks.map((task) => (
                    <div key={task.id} className="border-b border-border py-3 text-xs">
                      {task.task_type} · {task.status} · {formatDate(task.created_at)}
                    </div>
                  ))
                ) : (
                  <Empty
                    title="Nenhuma tarefa na fila"
                    detail="As tarefas de processamento aparecerão aqui."
                  />
                )}
              </section>
            </>
          )}
          <footer className="bottom-note">
            <span>Fiscalis · Inteligência tributária</span>
            <span className="flex items-center gap-2">
              <ShieldCheck size={12} />
              Acesso isolado por ambiente
            </span>
          </footer>
        </main>
      </div>
      <Dialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialog === "workspace"
                ? "Novo ambiente de trabalho"
                : dialog === "company"
                  ? "Nova empresa"
                  : "Central de ajuda"}
            </DialogTitle>
            <DialogDescription>
              {dialog === "workspace"
                ? "Escolha o modelo do seu ambiente."
                : dialog === "company"
                  ? "Consulte a Receita, revise os dados e cadastre a matriz."
                  : "Fundação da plataforma Fiscalis."}
            </DialogDescription>
          </DialogHeader>
          {dialog === "help" ? (
            <div className="text-sm text-muted-foreground leading-7">
              Acesse empresas, documentos e apuração pela navegação principal. Na Central de
              ferramentas, abra Monitor SEFAZ, pesquisa de NCM, consulta de CNPJ e atalhos para
              análise de XML e certificado digital.
            </div>
          ) : (
            <form
              className="form-stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const fields = new FormData(e.currentTarget);
                if (
                  dialog === "company" &&
                  (companyDraft.stateCode.length > 0 || companyDraft.municipalityCode.length > 0) &&
                  (!companyDraft.stateCode || !companyDraft.municipalityCode)
                ) {
                  toast.error("Informe a UF e o código IBGE completos antes de salvar.");
                  return;
                }
                setBusy(true);
                let companyCreated = false;
                try {
                  if (dialog === "workspace") {
                    const id = await addWorkspace({
                      data: {
                        name: String(fields.get("name")),
                        kind: fields.get("kind") === "company" ? "company" : "accounting_office",
                      },
                    });
                    await queryClient.invalidateQueries({ queryKey: ["workspace"] });
                    setDialog(null);
                    await navigate({ to: "/dashboard", search: { workspace: id } });
                    toast.success("Ambiente criado com sucesso.");
                  } else if (selected) {
                    const organizationData = organizationSchema.parse({
                      tenantId: selected.id,
                      legalName: companyDraft.legalName || String(fields.get("name")),
                      tradeName: companyDraft.tradeName || String(fields.get("tradeName") ?? ""),
                      cnpj: companyDraft.cnpj || String(fields.get("cnpj") ?? ""),
                    });
                    const organizationId = await addCompany({ data: organizationData });
                    companyCreated = true;
                    if (companyLookup && companyDraft.stateCode && companyDraft.municipalityCode) {
                      await saveMainLocation({
                        data: {
                          tenantId: selected.id,
                          organizationId,
                          cnpj: organizationData.cnpj,
                          stateCode: companyDraft.stateCode,
                          municipalityCode: companyDraft.municipalityCode,
                        },
                      });
                    }
                    await queryClient.invalidateQueries({ queryKey: ["workspace"] });
                    setDialog(null);
                    toast.success("Empresa cadastrada com sucesso.");
                  }
                } catch (err) {
                  if (companyCreated) {
                    await queryClient.invalidateQueries({ queryKey: ["workspace"] });
                    setDialog(null);
                  }
                  toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              {dialog === "workspace" ? (
                <>
                  <label>
                    Nome do ambiente
                    <Input
                      name="name"
                      required
                      minLength={2}
                      maxLength={120}
                      placeholder="Ex.: Escritório Contábil Silva"
                    />
                  </label>
                  <label>
                    Modelo de utilização
                    <select name="kind">
                      <option value="accounting_office">Escritório contábil</option>
                      <option value="company">Empresa independente</option>
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <label className="flex-1">
                      CNPJ da matriz
                      <Input
                        name="cnpj"
                        value={companyDraft.cnpj}
                        onChange={(event) => {
                          const nextCnpj = event.target.value;
                          currentCompanyCnpj.current = normalizeCnpj(nextCnpj);
                          companyLookupRequestId.current++;
                          companyLookupRequestCnpj.current = null;
                          companyAttemptedCnpj.current = null;
                          setCompanyLookupBusy(false);
                          setCompanyLookupCnpj("");
                          setCompanyDraft((current) => ({
                            ...current,
                            cnpj: nextCnpj,
                            ...(companyLookup
                              ? {
                                  legalName: "",
                                  tradeName: "",
                                  stateCode: "",
                                  municipality: "",
                                  municipalityCode: "",
                                  cnae: "",
                                }
                              : {}),
                          }));
                          setCompanyLookup(null);
                          setCompanyLookupError("");
                          if (isValidCnpj(nextCnpj)) {
                            void runCompanyCnpjLookup(nextCnpj);
                          }
                        }}
                        onBlur={(event) => {
                          if (isValidCnpj(event.currentTarget.value)) {
                            void runCompanyCnpjLookup(event.currentTarget.value);
                          }
                        }}
                        required
                        maxLength={32}
                        autoCapitalize="characters"
                        placeholder="00.000.000/0001-00"
                      />
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void runCompanyCnpjLookup(companyDraft.cnpj, true)}
                      disabled={companyLookupBusy || !isValidCnpj(companyDraft.cnpj)}
                    >
                      {companyLookupBusy
                        ? "Consultando…"
                        : companyLookupCnpj === normalizeCnpj(companyDraft.cnpj)
                          ? "Atualizar dados da Receita"
                          : "Preencher pela Receita Federal"}
                    </Button>
                  </div>
                  {companyLookupError && (
                    <p role="alert" className="text-sm text-destructive">
                      {companyLookupError}
                    </p>
                  )}
                  <label>
                    Razão social
                    <Input
                      name="name"
                      value={companyDraft.legalName}
                      onChange={(event) =>
                        setCompanyDraft((current) => ({
                          ...current,
                          legalName: event.target.value,
                        }))
                      }
                      required
                      minLength={2}
                      maxLength={200}
                      placeholder="Ex.: Comércio Silva Ltda."
                    />
                  </label>
                  <label>
                    Nome fantasia (opcional)
                    <Input
                      name="tradeName"
                      value={companyDraft.tradeName}
                      onChange={(event) =>
                        setCompanyDraft((current) => ({
                          ...current,
                          tradeName: event.target.value,
                        }))
                      }
                      maxLength={200}
                    />
                  </label>
                  {companyLookup && (
                    <>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <label>
                          UF da matriz
                          <Input
                            value={companyDraft.stateCode}
                            onChange={(event) =>
                              setCompanyDraft((current) => ({
                                ...current,
                                stateCode: event.target.value.toUpperCase(),
                              }))
                            }
                            maxLength={2}
                          />
                        </label>
                        <label>
                          Município
                          <Input
                            value={companyDraft.municipality}
                            onChange={(event) =>
                              setCompanyDraft((current) => ({
                                ...current,
                                municipality: event.target.value,
                              }))
                            }
                          />
                        </label>
                        <label>
                          Código IBGE
                          <Input
                            value={companyDraft.municipalityCode}
                            onChange={(event) =>
                              setCompanyDraft((current) => ({
                                ...current,
                                municipalityCode: event.target.value,
                              }))
                            }
                            inputMode="numeric"
                            maxLength={7}
                          />
                        </label>
                      </div>
                      <div className="rounded-md border border-border bg-muted p-3 text-sm">
                        <p className="font-medium">CNAE principal sugerido: {companyDraft.cnae}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Endereço consultado: {companyLookup.logradouro} {companyLookup.numero},{" "}
                          {companyLookup.bairro} · CEP {companyLookup.cep}
                        </p>
                        <p className="mt-2 text-xs text-muted-foreground">
                          UF e município IBGE serão salvos na matriz. O CNAE é uma sugestão para
                          revisão no perfil fiscal; o regime tributário não é inferido pela
                          consulta.
                        </p>
                      </div>
                    </>
                  )}
                </>
              )}
              <Button disabled={busy} type="submit">
                {busy
                  ? "Salvando…"
                  : dialog === "workspace"
                    ? "Criar ambiente"
                    : "Cadastrar empresa"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
