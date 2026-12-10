import { describe, expect, it, vi } from "vitest";
import { formatCnpj } from "@/features/workspace/cnpj";
import { lookupPublicCnpjData } from "@/features/workspace/cnpj-lookup";

const response = {
  razao_social: "Empresa Exemplo Ltda.",
  nome_fantasia: "Exemplo",
  cnae_fiscal: 6201501,
  logradouro: "Rua Exemplo",
  numero: "100",
  complemento: null,
  bairro: "Centro",
  cep: "01001000",
  municipio: "São Paulo",
  codigo_municipio: 3550308,
  uf: "SP",
};

describe("public CNPJ lookup", () => {
  it("validates input before making the request and maps the BrasilAPI response", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json(response));
    const result = await lookupPublicCnpjData("11.222.333/0001-81", fetcher);

    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://brasilapi.com.br/api/cnpj/v1/11222333000181");
    expect(result).toMatchObject({
      razao_social: "Empresa Exemplo Ltda.",
      nome_fantasia: "Exemplo",
      cnae_fiscal: "6201501",
      codigo_municipio: "3550308",
      uf: "SP",
    });
    expect(formatCnpj("11222333000181")).toBe("11.222.333/0001-81");
  });

  it("rejects invalid CNPJ without calling the API", async () => {
    const fetcher = vi.fn<typeof fetch>();

    await expect(lookupPublicCnpjData("00.000.000/0000-00", fetcher)).rejects.toThrow(
      "Informe um CNPJ válido",
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("surfaces HTTP failures without accepting an unvalidated response", async () => {
    const fetcher: typeof fetch = async () => new Response(null, { status: 503 });

    await expect(lookupPublicCnpjData("11.222.333/0001-81", fetcher)).rejects.toThrow("HTTP 503");
  });
});
