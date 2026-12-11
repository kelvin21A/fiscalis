import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { pageHead } from "@/features/workspace/metadata";
import { workspaceQuery } from "@/features/workspace/queries";
import { PrivateWorkspace } from "@/features/workspace/workspace-view";

export const Route = createFileRoute("/_authenticated/tools/cnpj")({
  validateSearch: z.object({
    workspace: z.string().uuid().optional(),
    company: z.string().uuid().optional(),
    establishment: z.string().uuid().optional(),
  }),
  loaderDeps: ({ search }) => ({ tenantId: search.workspace ?? null }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(workspaceQuery(deps.tenantId)),
  head: () =>
    pageHead(
      "Consulta pública de CNPJ",
      "Consulte dados cadastrais públicos de empresas brasileiras sem alterar o cadastro do Fiscalis.",
    ),
  component: Page,
});

function Page() {
  const search = Route.useSearch();
  return (
    <PrivateWorkspace
      section="tools"
      tool="cnpj"
      tenantId={search.workspace ?? null}
      companyId={search.company}
      establishmentId={search.establishment}
    />
  );
}
