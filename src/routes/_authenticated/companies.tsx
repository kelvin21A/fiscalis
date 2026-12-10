import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { PrivateWorkspace } from "@/features/workspace/workspace-view";
import { workspaceQuery } from "@/features/workspace/queries";
import { fiscalQuery } from "@/features/workspace/fiscal-queries";
import { pageHead } from "@/features/workspace/metadata";
export const Route = createFileRoute("/_authenticated/companies")({
  validateSearch: z.object({
    workspace: z.string().uuid().optional(),
    company: z.string().uuid().optional(),
    establishment: z.string().uuid().optional(),
  }),
  loaderDeps: ({ search }) => ({ tenantId: search.workspace ?? null }),
  loader: async ({ context, deps }) => {
    const workspace = await context.queryClient.ensureQueryData(workspaceQuery(deps.tenantId));
    if (workspace.selected) {
      await context.queryClient.ensureQueryData(fiscalQuery(workspace.selected.id));
    }
    return null;
  },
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
