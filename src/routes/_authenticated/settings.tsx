import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { PrivateWorkspace } from "@/features/workspace/workspace-view";
import { workspaceQuery } from "@/features/workspace/queries";
import { pageHead } from "@/features/workspace/metadata";
export const Route = createFileRoute("/_authenticated/settings")({
  validateSearch: z.object({ workspace: z.string().uuid().optional() }),
  loaderDeps: ({ search }) => ({ tenantId: search.workspace ?? null }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(workspaceQuery(deps.tenantId)),
  head: () => pageHead("Configurações", "Perfil, ambientes de trabalho e histórico de auditoria."),
  component: Page,
});
function Page() {
  const search = Route.useSearch();
  return <PrivateWorkspace section="settings" tenantId={search.workspace ?? null} />;
}
