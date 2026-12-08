import { queryOptions } from '@tanstack/react-query';
import { loadWorkspace } from './workspace.functions';
export const workspaceQuery = (tenantId: string | null) => queryOptions({ queryKey: ['workspace', tenantId], queryFn: () => loadWorkspace({ data: { tenantId } }), staleTime: 30_000 });
export type WorkspaceData = Awaited<ReturnType<typeof loadWorkspace>>;
export const emptyWorkspace: WorkspaceData = { workspaces: [], selected: null, organizations: [], documents: [], tasks: [], audit: [], productCount: 0, serviceCount: 0, establishmentCount: 0, userEmail: '', displayName: '' };
