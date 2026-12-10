import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { PrivateWorkspace } from "@/features/workspace/workspace-view";
import { workspaceQuery } from "@/features/workspace/queries";
import { pageHead } from "@/features/workspace/metadata";
export const Route = createFileRoute("/_authenticated/companies")({
  validateSearch: z.object({
    workspace: z.string().uuid().optional(),
    company: z.string().uuid().optional(),
    establishment: z.string().uuid().optional(),
  }),
  loaderDeps: ({ search }) => ({ tenantId: search.workspace ?? null }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(workspaceQuery(deps.tenantId)),
  head: () => pageHead("Empresas", "Empresas vinculadas ao seu ambiente de trabalho."),
  component: Page,
});
function Page() {
  const search = Route.useSearch();
  return (
    <PrivateWorkspace
      section="companies"
      tenantId={search.workspace ?? null}
      companyId={search.company}
      establishmentId={search.establishment}
    />
  );
}
