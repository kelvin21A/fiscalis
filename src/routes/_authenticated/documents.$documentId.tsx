import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { pageHead } from "@/features/workspace/metadata";
import { workspaceQuery } from "@/features/workspace/queries";
import { fiscalDocumentQuery } from "@/features/workspace/document-queries";
import { PrivateWorkspace } from "@/features/workspace/workspace-view";

export const Route = createFileRoute("/_authenticated/documents/$documentId")({
  validateSearch: z.object({
    workspace: z.string().uuid().optional(),
    company: z.string().uuid().optional(),
    establishment: z.string().uuid().optional(),
  }),
  loaderDeps: ({ search }) => ({ tenantId: search.workspace ?? null }),
  loader: async ({ context, deps, params }) => {
    const workspace = await context.queryClient.ensureQueryData(workspaceQuery(deps.tenantId));
    if (workspace.selected) {
      await context.queryClient.ensureQueryData(
        fiscalDocumentQuery(workspace.selected.id, params.documentId),
      );
    }
  },
  head: () =>
    pageHead(
      "Análise de documento fiscal",
      "Consulte itens, tributos e evidências de NCM preservados na importação do XML.",
    ),
  component: Page,
});

function Page() {
  const search = Route.useSearch();
  const params = Route.useParams();
  return (
    <PrivateWorkspace
      section="documents"
      tenantId={search.workspace ?? null}
      companyId={search.company}
      establishmentId={search.establishment}
      documentId={params.documentId}
    />
  );
}
