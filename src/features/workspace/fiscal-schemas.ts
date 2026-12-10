import { z } from "zod";
import { cnpjSchema } from "./schemas";
export const scopeSchema = z.object({
  tenantId: z.string().uuid(),
  organizationId: z.string().uuid(),
});
export const establishmentSchema = scopeSchema.extend({
  name: z.string().trim().min(2).max(200),
  cnpj: cnpjSchema,
  stateCode: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .optional(),
  municipalityCode: z
    .string()
    .regex(/^\d{7}$/)
    .optional(),
});
export const states = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;
export const regimeLabels = {
  simples_nacional: "Simples Nacional",
  lucro_presumido: "Lucro Presumido",
  lucro_real: "Lucro Real",
  mei: "MEI",
};
export const profileFiscalSchema = scopeSchema.extend({
  establishmentId: z.string().uuid(),
  regime: z.enum(["simples_nacional", "lucro_presumido", "lucro_real", "mei"]),
  cnae: z.string().regex(/^\d{7}$/, "CNAE deve ter 7 dígitos."),
  stateCode: z.enum(states),
  municipalityCode: z.string().regex(/^\d{7}$/, "Código IBGE deve ter 7 dígitos."),
  effectiveFrom: z.iso.date(),
  source: z.string().trim().min(3).max(500),
});
export const moneySchema = z
  .string()
  .regex(/^\d{1,12}(\.\d{1,2})?$/, "Informe um valor positivo com até duas casas decimais.");
export const percentSchema = z
  .string()
  .regex(/^\d{1,3}(\.\d{1,4})?$/)
  .refine((v) => Number(v) <= 100, "Percentual deve estar entre 0 e 100.");
export const simulationSchema = scopeSchema
  .extend({
    establishmentId: z.string().uuid(),
    period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    tax: z.string().trim().min(2).max(80),
    revenue: moneySchema,
    exclusions: moneySchema,
    reduction: percentSchema,
    rate: percentSchema,
    credits: moneySchema,
    source: z.string().trim().min(3).max(500),
  })
  .refine((v) => Number(v.exclusions) <= Number(v.revenue), {
    message: "Exclusões não podem superar a receita.",
    path: ["exclusions"],
  });
export const simplesSchema = scopeSchema
  .extend({
    establishmentId: z.string().uuid(),
    period: z
      .string()
      .regex(
        /^(201[8-9]|202[0-6])-(0[1-9]|1[0-2])$/,
        "Vigência suportada: janeiro de 2018 a dezembro de 2026.",
      ),
    annex: z.enum(["I", "II", "III", "IV", "V"]),
    revenue: moneySchema,
    exclusions: moneySchema,
    rbt12: moneySchema.refine(
      (v) => Number(v) > 0 && Number(v) <= 3600000,
      "RBT12 deve ser maior que zero e até R$ 3.600.000.",
    ),
    payroll12: moneySchema,
    factorR: z.boolean(),
    standardCase: z.literal(true, { error: "Confirme o cenário ordinário antes de calcular." }),
  })
  .refine((v) => Number(v.exclusions) <= Number(v.revenue), {
    message: "Exclusões não podem superar a receita.",
    path: ["exclusions"],
  })
  .refine((v) => !v.factorR || v.annex === "III" || v.annex === "V", {
    message: "Fator R aplica-se somente às atividades dos anexos III/V.",
    path: ["annex"],
  });
