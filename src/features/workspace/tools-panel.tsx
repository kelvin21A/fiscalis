import { Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calculator,
  FileSearch,
  FileText,
  KeyRound,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CnpjLookupPanel } from "./cnpj-lookup-panel";
import { NcmLookupPanel } from "./ncm-lookup-panel";
import { SefazMonitorPanel, SefazNationalMonitorPanel } from "./sefaz-monitor-panel";
import type { WorkspaceData } from "./queries";

export type ToolView = "hub" | "sefaz" | "ncm" | "cnpj";

interface ToolsPanelProps {
  tenantId: string;
  organizations: WorkspaceData["organizations"];
  initialCompanyId?: string | undefined;
  initialEstablishmentId?: string | undefined;
  view?: ToolView;
  ncmTerm?: string;
}

function ToolBackLink({
  search,
}: {
  search: { workspace: string; company?: string | undefined; establishment?: string | undefined };
}) {
  return (
    <Button asChild variant="ghost" size="sm" className="mb-2">
      <Link to="/tools" search={search}>
        <ArrowLeft size={15} />
        Central de ferramentas
      </Link>
    </Button>
  );
}

function ToolContext({
  tenantId,
  organizations,
  company,
  establishment,
  view,
  ncmTerm,
}: {
  tenantId: string;
  organizations: WorkspaceData["organizations"];
  company: WorkspaceData["organizations"][number] | undefined;
  establishment: WorkspaceData["organizations"][number]["establishments"][number] | undefined;
  view: "sefaz" | "cnpj" | "ncm";
  ncmTerm?: string;
}) {
  const navigate = useNavigate();
  const establishments = company?.establishments ?? [];

  const updateContext = (companyId: string, establishmentId: string | undefined) => {
    const search = { workspace: tenantId, company: companyId, establishment: establishmentId };
    if (view === "cnpj") {
      void navigate({ to: "/tools/cnpj", search });
    } else if (view === "ncm") {
      void navigate({
        to: "/tools/ncm",
        search: { ...search, ncm: ncmTerm || undefined },
      });
    } else {
      void navigate({ to: "/tools/sefaz", search });
    }
  };

  return (
    <section className="data-section">
      <div className="section-head">
        <div>
          <h2>Empresa em análise</h2>
          <p>A seleção fica no endereço da página e acompanha os atalhos entre ferramentas.</p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-xs font-medium">
          Empresa
          <select
            className="h-10 rounded-md border border-input bg-card px-3"
            aria-label="Empresa das ferramentas fiscais"
            value={company?.id ?? ""}
            onChange={(event) => {
              const nextCompany = organizations.find((entry) => entry.id === event.target.value);
              updateContext(event.target.value, nextCompany?.establishments[0]?.id);
            }}
          >
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.trade_name || organization.legal_name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-xs font-medium">
          Estabelecimento
          <select
            className="h-10 rounded-md border border-input bg-card px-3"
            aria-label="Estabelecimento das ferramentas fiscais"
            value={establishment?.id ?? ""}
            onChange={(event) => {
              if (company) updateContext(company.id, event.target.value);
            }}
            disabled={establishments.length === 0}
          >
            {establishments.length === 0 && <option value="">Nenhum estabelecimento</option>}
            {establishments.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name} · {entry.cnpj} · {entry.state_code ?? "UF não informada"}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}

function ToolSubnav({
  search,
  active,
}: {
  search: { workspace: string; company?: string | undefined; establishment?: string | undefined };
  active: ToolView;
}) {
  const items = [
    { title: "Todas", to: "/tools", value: "hub" as const },
    { title: "SEFAZ", to: "/tools/sefaz", value: "sefaz" as const },
    { title: "NCM", to: "/tools/ncm", value: "ncm" as const },
    { title: "CNPJ", to: "/tools/cnpj", value: "cnpj" as const },
  ];

  return (
    <nav className="tool-subnav" aria-label="Navegação das ferramentas">
      {items.map((item) => (
        <Link
          key={item.value}
          to={item.to}
          search={search}
          className={active === item.value ? "active" : ""}
          aria-current={active === item.value ? "page" : undefined}
        >
          {item.title}
        </Link>
      ))}
    </nav>
  );
}

export function ToolsPanel({
  tenantId,
  organizations,
  initialCompanyId,
  initialEstablishmentId,
  view = "hub",
  ncmTerm = "",
}: ToolsPanelProps) {
  const navigate = useNavigate();
  const company = organizations.find((entry) => entry.id === initialCompanyId) ?? organizations[0];
  const establishments = company?.establishments ?? [];
  const establishment =
    establishments.find((entry) => entry.id === initialEstablishmentId) ?? establishments[0];
  const contextSearch = {
    workspace: tenantId,
    company: company?.id,
    establishment: establishment?.id,
  };

  if (view === "sefaz") {
    return (
      <div>
        <ToolBackLink search={contextSearch} />
        <ToolSubnav search={contextSearch} active="sefaz" />
        {organizations.length > 0 && (
          <ToolContext
            tenantId={tenantId}
            organizations={organizations}
            company={company}
            establishment={establishment}
            view="sefaz"
          />
        )}
        {establishment ? (
          <SefazMonitorPanel uf={establishment.state_code} />
        ) : (
          <section className="data-section">
            <p className="rounded-md border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
              Cadastre um estabelecimento com UF para acompanhar o autorizador de origem. O monitor
              nacional continua disponível abaixo.
            </p>
          </section>
        )}
        <SefazNationalMonitorPanel />
      </div>
    );
  }

  if (view === "ncm") {
    return (
      <div>
        <ToolBackLink search={contextSearch} />
        <ToolSubnav search={contextSearch} active="ncm" />
        {organizations.length > 0 && (
          <ToolContext
            tenantId={tenantId}
            organizations={organizations}
            company={company}
            establishment={establishment}
            view="ncm"
            ncmTerm={ncmTerm}
          />
        )}
        <NcmLookupPanel
          term={ncmTerm}
          onTermChange={(term) =>
            void navigate({
              to: "/tools/ncm",
              search: { ...contextSearch, ncm: term.length > 0 ? term : undefined },
            })
          }
        />
      </div>
    );
  }

  if (view === "cnpj") {
    return (
      <div>
        <ToolBackLink search={contextSearch} />
        <ToolSubnav search={contextSearch} active="cnpj" />
        {organizations.length > 0 && (
          <ToolContext
            tenantId={tenantId}
            organizations={organizations}
            company={company}
            establishment={establishment}
            view="cnpj"
          />
        )}
        <CnpjLookupPanel initialCnpj={establishment?.cnpj} />
      </div>
    );
  }

  const toolCards = [
    {
      title: "Monitor SEFAZ",
      description: "Veja as 27 UFs, os servidores de contingência e a situação da filial.",
      detail: "Fonte oficial · atualização automática",
      icon: Activity,
      to: "/tools/sefaz",
      action: "Abrir monitor",
    },
    {
      title: "Pesquisa de NCM",
      description: "Localize famílias de produtos e pontos que exigem revisão tributária.",
      detail: "Triagem segura · fontes legais",
      icon: Search,
      to: "/tools/ncm",
      action: "Pesquisar NCM",
    },
    {
      title: "Consulta de CNPJ",
      description: "Consulte razão social, CNAE, endereço e município em fonte pública.",
      detail: "Consulta informativa · não altera o cadastro",
      icon: Building2,
      to: "/tools/cnpj",
      action: "Consultar CNPJ",
    },
    {
      title: "Análise de XML",
      description: "Importe NF-e ou NFC-e e revise tributos e NCM de cada item.",
      detail: "Arquivo privado · titularidade validada",
      icon: FileSearch,
      to: "/documents",
      action: "Analisar XML",
    },
    {
      title: "Apuração tributária",
      description: "Configure o perfil fiscal e simule o Simples Nacional com memória de cálculo.",
      detail: "Parâmetros explícitos · histórico privado",
      icon: Calculator,
      to: "/fiscal",
      action: "Abrir apuração",
    },
    {
      title: "Certificado digital A1",
      description: "Valide titularidade e validade do certificado de cada estabelecimento.",
      detail: "Arquivo e senha processados no servidor",
      icon: KeyRound,
      to: "/companies",
      action: "Gerenciar certificados",
    },
  ] as const;

  return (
    <div className="space-y-6">
      <ToolSubnav search={contextSearch} active="hub" />
      <section className="tool-hub-section">
        <div className="section-head">
          <div>
            <h2>O que você precisa fazer?</h2>
            <p>Entre direto na ferramenta sem perder o ambiente, a empresa e a filial atuais.</p>
          </div>
          {company && (
            <span className="live-label">{company.trade_name || company.legal_name}</span>
          )}
        </div>
        <div className="tool-quick-links" aria-label="Ferramentas rápidas">
          {[
            toolCards[1],
            toolCards[0],
            toolCards[2],
          ].map((tool) => (
            <Link
              key={tool.title}
              to={tool.to}
              search={contextSearch}
              className="tool-quick-link"
            >
              <span className="tool-quick-icon">
                <tool.icon size={18} />
              </span>
              <span className="min-w-0">
                <strong>{tool.title}</strong>
                <small>{tool.description}</small>
              </span>
              <ArrowRight size={16} className="ml-auto shrink-0" />
            </Link>
          ))}
        </div>
      </section>

      <div className="tool-flow-grid">
        {[
          { title: "Documentos e análise", tools: [toolCards[3]], step: "01" },
          { title: "Apuração tributária", tools: [toolCards[4]], step: "02" },
          { title: "Cadastros e certificados", tools: [toolCards[5]], step: "03" },
        ].map((group) => (
          <section key={group.title} className="tool-group">
            <div className="tool-group-head">
              <span>{group.step}</span>
              <h2>{group.title}</h2>
            </div>
            {group.tools.map((tool) => (
              <article key={tool.title} className="tool-flow-card">
                <div>
                  <h3>{tool.title}</h3>
                  <p>{tool.description}</p>
                  <small>{tool.detail}</small>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link to={tool.to} search={contextSearch}>
                    {tool.action}
                    <ArrowRight size={14} />
                  </Link>
                </Button>
              </article>
            ))}
          </section>
        ))}
      </div>

      <section className="tool-hub-section">
        <div className="section-head">
          <div>
            <h2>Fluxo recomendado</h2>
            <p>Um caminho simples para transformar documentos em revisão fiscal rastreável.</p>
          </div>
        </div>
        <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            ["1", "Cadastre", "Empresa, CNPJ, perfil fiscal e certificado do estabelecimento."],
            ["2", "Importe", "Envie o XML e confirme a titularidade pelo emitente ou destinatário."],
            ["3", "Revise", "Confira NCM, CST/CSOSN e evidências de monofásico ou ICMS-ST."],
            ["4", "Calcule", "Use parâmetros confirmados e preserve a memória de cada simulação."],
          ].map(([number, title, description]) => (
            <li key={number} className="rounded-lg border border-border bg-card p-4">
              <span className="text-xs font-semibold text-primary">Etapa {number}</span>
              <h3 className="mt-2 text-sm font-semibold">{title}</h3>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{description}</p>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild size="sm">
            <Link to="/companies" search={contextSearch}>
              <Building2 size={15} />
              Começar pelas empresas
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/documents" search={contextSearch}>
              <FileText size={15} />
              Ir para documentos
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
