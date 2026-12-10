import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  establishmentSchema,
  profileFiscalSchema,
  simulationSchema,
  simplesSchema,
} from "./fiscal-schemas";
export const loadFiscal = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ tenantId: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const [establishments, profiles, calculations] = await Promise.all([
      db.from("establishments").select("*").eq("tenant_id", data.tenantId).order("created_at"),
      db
        .from("establishment_fiscal_profiles")
        .select("*")
        .eq("tenant_id", data.tenantId)
        .order("effective_from", { ascending: false }),
      db
        .from("tax_calculations")
        .select("*")
        .eq("tenant_id", data.tenantId)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    if (establishments.error || profiles.error || calculations.error)
      throw new Error("Não foi possível carregar os cadastros fiscais.");
    return {
      establishments: establishments.data ?? [],
      profiles: profiles.data ?? [],
      calculations: calculations.data ?? [],
    };
  });
export const addEstablishment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(establishmentSchema)
  .handler(async ({ data, context }) => {
    const { data: rows, error: lookupError } = await context.supabase
      .from("establishments")
      .select("id")
      .eq("tenant_id", data.tenantId)
      .eq("cnpj", data.cnpj);
    if (lookupError) throw new Error("Não foi possível verificar o CNPJ.");
    if (rows.length) throw new Error("CNPJ já cadastrado neste ambiente.");
    const result = await context.supabase
      .from("establishments")
      .insert({
        tenant_id: data.tenantId,
        organization_id: data.organizationId,
        name: data.name,
        cnpj: data.cnpj,
        state_code: data.stateCode ?? null,
        municipality_code: data.municipalityCode ?? null,
      })
      .select("id")
      .single();
    if (result.error)
      throw new Error("Não foi possível salvar o estabelecimento. Verifique sua permissão.");
    return result.data;
  });
export const addFiscalProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(profileFiscalSchema)
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("establishment_fiscal_profiles")
      .insert({
        tenant_id: data.tenantId,
        organization_id: data.organizationId,
        establishment_id: data.establishmentId,
        regime: data.regime,
        cnae: data.cnae,
        state_code: data.stateCode,
        municipality_code: data.municipalityCode,
        effective_from: data.effectiveFrom,
        source: data.source,
      })
      .select("id")
      .single();
    if (result.error)
      throw new Error(
        result.error.code === "23505"
          ? "Já existe um perfil com este início de vigência. Registre uma nova vigência."
          : "Não foi possível salvar o perfil fiscal. Verifique os dados e sua permissão.",
      );
    return result.data;
  });
export const simulateExplicit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(simulationSchema)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("simulate_tax", {
      t: data.tenantId,
      o: data.organizationId,
      e: data.establishmentId,
      calculation_period: `${data.period}-01`,
      tax: data.tax,
      revenue_value: Number(data.revenue),
      exclusions_value: Number(data.exclusions),
      reduction: Number(data.reduction),
      rate: Number(data.rate),
      credit_value: Number(data.credits),
      reference_source: data.source,
    });
    if (result.error)
      throw new Error(
        "Não foi possível calcular. Confira o CNPJ, a vigência do perfil e sua permissão.",
      );
    return result.data;
  });
export const simulateSimples = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(simplesSchema)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("simulate_simples", {
      t: data.tenantId,
      o: data.organizationId,
      e: data.establishmentId,
      calculation_period: `${data.period}-01`,
      requested_annex: data.annex,
      revenue_value: Number(data.revenue),
      exclusions_value: Number(data.exclusions),
      rbt_value: Number(data.rbt12),
      payroll_value: Number(data.payroll12),
      use_factor_r: data.factorR,
      ordinary_case: data.standardCase,
    });
    if (result.error)
      throw new Error(
        "Não foi possível simular. Exige perfil vigente no Simples Nacional e cenário ordinário dentro dos limites.",
      );
    return result.data;
  });
