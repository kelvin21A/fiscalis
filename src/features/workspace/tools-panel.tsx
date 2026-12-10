import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CnpjLookupPanel } from "./cnpj-lookup-panel";
import { NcmLookupPanel } from "./ncm-lookup-panel";
import { SefazMonitorPanel, SefazNationalMonitorPanel } from "./sefaz-monitor-panel";
import type { WorkspaceData } from "./queries";

export function ToolsPanel({
  organizations,
  initialCompanyId,
  initialEstablishmentId,
}: {
  organizations: WorkspaceData["organizations"];
  initialCompanyId?: string | undefined;
  initialEstablishmentId?: string | undefined;
}) {
  const [companyId, setCompanyId] = useState(initialCompanyId ?? "");
  const [establishmentId, setEstablishmentId] = useState(initialEstablishmentId ?? "");

  useEffect(() => {
    setCompanyId(initialCompanyId ?? "");
    setEstablishmentId(initialEstablishmentId ?? "");
  }, [initialCompanyId, initialEstablishmentId]);

  const company = organizations.find((entry) => entry.id === companyId) ?? organizations[0];
  const establishments = company?.establishments ?? [];
  const establishment =
    establishments.find((entry) => entry.id === establishmentId) ?? establishments[0];

  if (!company) {
    return (
      <section className="empty-state">
        <h2>Nenhuma empresa cadastrada</h2>
        <p>Cadastre uma empresa e um estabelecimento para começar a usar as ferramentas fiscais.</p>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section className="data-section">
        <div className="section-head">
          <div>
            <h2>Contexto das ferramentas</h2>
            <p>As consultas e validações usam a empresa e o estabelecimento selecionados.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Empresa
            <select
              aria-label="Empresa das ferramentas fiscais"
              value={company.id}
              onChange={(event) => {
                setCompanyId(event.target.value);
                setEstablishmentId("");
              }}
            >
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
              aria-label="Estabelecimento das ferramentas fiscais"
              value={establishment?.id ?? ""}
              onChange={(event) => setEstablishmentId(event.target.value)}
              disabled={establishments.length === 0}
            >
              <option value="" disabled>
                Selecione um estabelecimento
              </option>
              {establishments.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name} · {entry.cnpj} · {entry.state_code ?? "UF não informada"}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <Tabs defaultValue="sefaz-national" className="space-y-4">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 md:grid-cols-4">
          <TabsTrigger value="sefaz-national">Monitor nacional</TabsTrigger>
          <TabsTrigger value="sefaz">Monitor SEFAZ</TabsTrigger>
          <TabsTrigger value="ncm">Pesquisa NCM</TabsTrigger>
          <TabsTrigger value="cnpj">Consulta CNPJ</TabsTrigger>
        </TabsList>

        <TabsContent value="sefaz-national">
          <SefazNationalMonitorPanel />
        </TabsContent>

        <TabsContent value="sefaz">
          {establishment ? (
            <SefazMonitorPanel uf={establishment.state_code} />
          ) : (
            <p className="empty-state">Cadastre um estabelecimento para acompanhar a SEFAZ.</p>
          )}
        </TabsContent>

        <TabsContent value="ncm">
          <NcmLookupPanel />
        </TabsContent>

        <TabsContent value="cnpj">
          <CnpjLookupPanel initialCnpj={establishment?.cnpj} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
