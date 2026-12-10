import { createServerFn } from "@tanstack/react-start";
import { z } from "zod/v4";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isValidCnpj, normalizeCnpj } from "./cnpj";

const nullableText = z
  .string()
  .nullish()
  .transform((value) => value ?? "");
const cnaeValue = z
  .union([z.string(), z.number()])
  .transform(String)
  .pipe(z.string().regex(/^\d{7}$/, "A API retornou um CNAE inválido."));
const municipalityCodeValue = z
  .union([z.string(), z.number()])
  .transform(String)
  .pipe(z.string().regex(/^\d{7}$/, "A API retornou um código IBGE inválido."));

export const publicCnpjSchema = z.object({
  razao_social: z.string().trim().min(1),
  nome_fantasia: nullableText,
  cnae_fiscal: cnaeValue,
  logradouro: nullableText,
  numero: nullableText,
  complemento: nullableText,
  bairro: nullableText,
  cep: nullableText,
  municipio: z.string().trim().min(1),
  codigo_municipio: municipalityCodeValue,
  uf: z.string().regex(/^[A-Z]{2}$/),
});

export type PublicCnpjData = z.infer<typeof publicCnpjSchema>;

const lookupInputSchema = z.object({ cnpj: z.string().trim().min(1).max(32) });
const BRASIL_API_TIMEOUT_MS = 8_000;

export async function lookupPublicCnpjData(
  input: string,
  fetcher: typeof fetch = fetch,
): Promise<PublicCnpjData> {
  const cnpj = normalizeCnpj(input);
  if (!isValidCnpj(cnpj)) throw new Error("Informe um CNPJ válido para consultar.");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), BRASIL_API_TIMEOUT_MS);
  try {
    const response = await fetcher(
      `https://brasilapi.com.br/api/cnpj/v1/${encodeURIComponent(cnpj)}`,
      { method: "GET", headers: { Accept: "application/json" }, signal: controller.signal },
    );
    if (!response.ok) {
      throw new Error(`Consulta pública indisponível (HTTP ${response.status}).`);
    }

    let responseBody: unknown;
    try {
      responseBody = await response.json();
    } catch {
      throw new Error("A consulta pública retornou uma resposta inválida.");
    }
    return publicCnpjSchema.parse(responseBody);
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("A consulta pública excedeu o tempo limite de 8 segundos.");
    }
    if (error instanceof Error && error.message.startsWith("Consulta pública")) throw error;
    if (error instanceof z.ZodError)
      throw new Error("A consulta pública retornou dados incompletos ou inválidos.");
    throw new Error("Não foi possível consultar a BrasilAPI. Tente novamente.");
  } finally {
    clearTimeout(timeout);
  }
}

export const lookupPublicCnpj = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(lookupInputSchema)
  .handler(async ({ data }) => lookupPublicCnpjData(data.cnpj));
