import { queryOptions } from '@tanstack/react-query';
import { loadFiscal } from './fiscal.functions';
export const fiscalQuery = (tenantId: string) => queryOptions({ queryKey:['fiscal',tenantId], queryFn:() => loadFiscal({ data:{ tenantId } }), staleTime:30_000 });