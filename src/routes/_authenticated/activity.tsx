import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { pageHead } from "@/features/workspace/metadata";
export const Route = createFileRoute("/_authenticated/activity")({
  validateSearch: z.object({ workspace: z.string().uuid().optional() }),
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/settings", search: { workspace: search.workspace } });
  },
  head: () => pageHead("Atividade e auditoria", "Histórico de ações e tarefas de processamento."),
});
