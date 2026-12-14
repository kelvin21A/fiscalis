import { queryOptions } from "@tanstack/react-query";
import { loadFiscalDocument } from "./documents.functions";

export const fiscalDocumentQuery = (tenantId: string, documentId: string) =>
  queryOptions({
    queryKey: ["fiscal-document", tenantId, documentId],
    queryFn: () => loadFiscalDocument({ data: { tenantId, documentId } }),
    staleTime: 30_000,
  });
