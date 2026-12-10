import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const certificateValidationSchema = z.object({
  tenantId: z.string().uuid(),
  organizationId: z.string().uuid(),
  establishmentId: z.string().uuid(),
  pfxBase64: z.string().min(1).max(7_000_000),
  password: z.string().min(1).max(1024),
});

export const validateA1Certificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(certificateValidationSchema)
  .handler(async ({ data, context }) => {
    const { data: establishment, error } = await context.supabase
      .from("establishments")
      .select("id,cnpj")
      .eq("tenant_id", data.tenantId)
      .eq("organization_id", data.organizationId)
      .eq("id", data.establishmentId)
      .maybeSingle();
    if (error) throw new Error("Não foi possível verificar o estabelecimento e sua permissão.");
    if (!establishment) throw new Error("Estabelecimento não encontrado neste ambiente.");

    const { inspectA1Certificate } = await import("./certificate-manager.server");
    return inspectA1Certificate(data.pfxBase64, data.password, establishment.cnpj);
  });
