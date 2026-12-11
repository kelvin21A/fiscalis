import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { pageHead } from "@/features/workspace/metadata";
import { workspaceQuery } from "@/features/workspace/queries";
import { PrivateWorkspace } from "@/features/workspace/workspace-view";

export const Route = createFileRoute("/_authenticated/tools/ncm")({
  validateSearch: z.object({
    workspace: z.string().uuid().optional(),
    company: z.string().uuid().optional(),
    establishment: z.string().uuid().optional(),
    ncm: z.string().optional(),
  }),
  loaderDeps: ({ search }) => ({ tenantId: search.workspace ?? null }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(workspaceQuery(deps.tenantId)),
  head: () =>
    pageHead(
      "Pesquisa de NCM",
      "Pesquise famílias de NCM e identifique pontos de conferência tributária sem classificação automática.",
    ),
  component: Page,
});

function Page() {
  const search = Route.useSearch();
  return (
    <PrivateWorkspace
      section="tools"
      tool="ncm"
      tenantId={search.workspace ?? null}
      companyId={search.company}
      establishmentId={search.establishment}
      ncmTerm={search.ncm ?? ""}
    />
  );
}
