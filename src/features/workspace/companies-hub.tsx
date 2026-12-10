import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Building2, Calculator, FileText, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { fiscalQuery } from "./fiscal-queries";
import { normalizeCnpj, formatCnpj } from "./cnpj";
import { regimeLabels } from "./fiscal-schemas";
import { CertificatePanel } from "./certificate-panel";
import type { CertificateMetadata } from "./certificate-manager";
import type { WorkspaceData } from "./queries";

type Organization = WorkspaceData["organizations"][number];
type Establishment = Organization["establishments"][number];

interface CertificateTarget {
  organization: Organization;
  establishment: Establishment;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

function branchType(cnpj: string): "Matriz" | "Filial" {
  return normalizeCnpj(cnpj).slice(8, 12) === "0001" ? "Matriz" : "Filial";
}

function regimeLabel(regime: string): string {
  return Object.entries(regimeLabels).find(([key]) => key === regime)?.[1] ?? regime;
}

function certificateDisplay(metadata: CertificateMetadata | undefined) {
  if (!metadata) {
    return {
      label: "Pendente de certificado",
      className: "bg-muted text-muted-foreground",
    };
  }
  if (metadata.status === "expired") {
    return { label: "Certificado expirado", className: "bg-destructive/10 text-destructive" };
  }
  if (metadata.status === "expiring") {
    return {
      label: `Expira em ${metadata.daysRemaining} dia(s)`,
      className: "bg-warning-soft text-warning",
    };
  }
  return {
    label: `Válido até ${formatDate(metadata.validTo)}`,
    className: "bg-success-soft text-primary",
  };
}

export function CompaniesHub({
  tenantId,
  organizations,
}: {
  tenantId: string;
  organizations: WorkspaceData["organizations"];
}) {
  const { data: fiscal } = useSuspenseQuery(fiscalQuery(tenantId));
  const [search, setSearch] = useState("");
  const [certificateTarget, setCertificateTarget] = useState<CertificateTarget | null>(null);
  const [sessionCertificates, setSessionCertificates] = useState<
    Record<string, CertificateMetadata>
  >({});
  const today = new Date().toISOString().slice(0, 10);
  const query = search.toLocaleLowerCase("pt-BR").replace(/[./-]/g, "");
  const visibleOrganizations = organizations.filter((organization) =>
    `${organization.legal_name} ${organization.trade_name ?? ""} ${organization.establishments
      .map((establishment) => establishment.cnpj)
      .join(" ")}`
      .toLocaleLowerCase("pt-BR")
      .replace(/[./-]/g, "")
      .includes(query),
  );
  const establishmentCount = organizations.reduce(
    (count, organization) => count + organization.establishments.length,
    0,
  );

  return (
    <>
      <section className="data-section">
        <div className="section-head">
          <div>
            <h2>Empresas &amp; Filiais</h2>
            <p>
              {organizations.length} empresa(s) · {establishmentCount} estabelecimento(s)
            </p>
          </div>
          <Input
            className="max-w-64"
            aria-label="Buscar empresas ou CNPJ"
            placeholder="Buscar empresa ou CNPJ…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="space-y-4">
          {visibleOrganizations.map((organization) => (
            <article key={organization.id} className="rounded-lg border border-border">
              <details>
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4">
                  <span className="metric-icon">
                    <Building2 size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{organization.legal_name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {organization.trade_name || "Sem nome fantasia"}
                    </span>
                  </span>
                  <span className="live-label">
                    {organization.establishments.length} estabelecimento(s)
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {organization.status === "active" ? "Ativa" : "Arquivada"}
                  </span>
                </summary>
                <div className="divide-y divide-border border-t border-border">
                  {organization.establishments.length ? (
                    organization.establishments.map((establishment) => {
                      const profile = fiscal.profiles.find(
                        (candidate) =>
                          candidate.establishment_id === establishment.id &&
                          candidate.effective_from <= today,
                      );
                      const certificate = sessionCertificates[establishment.id];
                      const certificateBadge = certificateDisplay(certificate);

                      return (
                        <div
                          key={establishment.id}
                          className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{formatCnpj(establishment.cnpj)}</span>
                              <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                                {branchType(establishment.cnpj)}
                              </span>
                            </div>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {establishment.name}
                              {establishment.state_code ? ` · ${establishment.state_code}` : ""}
                            </p>
                          </div>

                          <div className="space-y-2">
                            <div>
                              <p className="text-xs text-muted-foreground">Regime tributário</p>
                              <span className="live-label">
                                {profile ? regimeLabel(profile.regime) : "Perfil fiscal pendente"}
                              </span>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground">Certificado A1</p>
                              <span className={`inline-flex rounded-full px-2.5 py-1 text-xs ${certificateBadge.className}`}>
                                {certificateBadge.label}
                                {certificate ? " · nesta sessão" : ""}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setCertificateTarget({ organization, establishment })
                              }
                            >
                              <KeyRound size={15} />
                              Anexar / atualizar A1
                            </Button>
                            <Button asChild size="sm">
                              <Link
                                to="/fiscal"
                                search={{
                                  workspace: tenantId,
                                  company: organization.id,
                                  establishment: establishment.id,
                                }}
                              >
                                <Calculator size={15} />
                                Apurar impostos
                              </Link>
                            </Button>
                            <Button asChild variant="ghost" size="sm">
                              <Link
                                to="/documents"
                                search={{
                                  workspace: tenantId,
                                  company: organization.id,
                                  establishment: establishment.id,
                                }}
                              >
                                <FileText size={15} />
                                Ver documentos
                              </Link>
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="p-4 text-sm text-muted-foreground">
                      Nenhum estabelecimento cadastrado para esta empresa.
                    </p>
                  )}
                </div>
              </details>
            </article>
          ))}
          {visibleOrganizations.length === 0 && (
            <div className="empty-state">
              <h3>{query ? "Nenhum resultado encontrado" : "Nenhuma empresa cadastrada"}</h3>
              <p>
                {query
                  ? "Tente buscar por outra razão social, nome fantasia ou CNPJ."
                  : "Cadastre uma empresa para começar a organizar suas filiais."}
              </p>
            </div>
          )}
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          A validação do certificado é temporária nesta versão; os metadados ainda não são
          persistidos no banco.
        </p>
      </section>

      <Dialog
        open={certificateTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCertificateTarget(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Anexar ou validar certificado A1</DialogTitle>
            <DialogDescription>
              {certificateTarget
                ? `${certificateTarget.organization.legal_name} · ${formatCnpj(certificateTarget.establishment.cnpj)}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {certificateTarget && (
            <CertificatePanel
              tenantId={tenantId}
              organizationId={certificateTarget.organization.id}
              establishment={certificateTarget.establishment}
              onValidated={(metadata) => {
                setSessionCertificates((current) => ({
                  ...current,
                  [certificateTarget.establishment.id]: metadata,
                }));
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
