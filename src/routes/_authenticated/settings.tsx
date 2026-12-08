import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { PrivateWorkspace } from '@/features/workspace/workspace-view';
import { workspaceQuery } from '@/features/workspace/queries';
import { pageHead } from '@/features/workspace/metadata';
export const Route = createFileRoute('/_authenticated/settings')({
  validateSearch: z.object({ workspace: z.string().uuid().optional() }),
  loaderDeps: ({ search }) => ({ tenantId: search.workspace ?? null }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(workspaceQuery(deps.tenantId)),
   head: () => pageHead('Perfil e ambientes', 'Seu perfil pessoal e ambientes de escritórios contábeis e empresas independentes.'),
  component: Page,
});
function Page() { const search = Route.useSearch(); return <PrivateWorkspace section="settings" tenantId={search.workspace ?? null} />; }
