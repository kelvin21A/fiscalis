import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCnpj } from "./cnpj";
import { lookupPublicCnpj, type PublicCnpjData } from "./cnpj-lookup";

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-background p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium">{value || "Não informado"}</dd>
    </div>
  );
}

export function CnpjLookupPanel({ initialCnpj }: { initialCnpj?: string | undefined }) {
  const queryCnpj = useServerFn(lookupPublicCnpj);
  const [cnpj, setCnpj] = useState(initialCnpj ?? "");
  const [data, setData] = useState<PublicCnpjData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setCnpj(initialCnpj ?? "");
    setData(null);
    setError("");
  }, [initialCnpj]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setData(null);
    try {
      setData(await queryCnpj({ data: { cnpj } }));
    } catch (lookupError) {
      setError(
        lookupError instanceof Error
          ? lookupError.message
          : "Não foi possível consultar os dados públicos do CNPJ.",
      );
    } finally {
      setBusy(false);
    }
  };

  const address = data
    ? [data.logradouro, data.numero, data.complemento, data.bairro].filter(Boolean).join(", ")
    : "";

  return (
    <section className="data-section">
      <div className="section-head">
        <div>
          <h2>Consulta pública de CNPJ</h2>
          <p>Consulte dados cadastrais públicos pela BrasilAPI, sem alterar o cadastro.</p>
        </div>
      </div>

      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(event) => void submit(event)}
      >
        <label className="flex-1">
          CNPJ
          <Input
            value={cnpj}
            onChange={(event) => setCnpj(event.target.value)}
            placeholder="00.000.000/0000-00"
            autoComplete="off"
            maxLength={32}
            required
          />
        </label>
        <Button type="submit" disabled={busy || cnpj.trim().length === 0}>
          {busy ? "Consultando…" : "Consultar dados públicos"}
        </Button>
      </form>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {data && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-semibold">{data.razao_social}</h3>
              <p className="text-sm text-muted-foreground">
                {formatCnpj(cnpj)} · {data.nome_fantasia || "Sem nome fantasia"}
              </p>
            </div>
            <span className="live-label">Consulta concluída</span>
          </div>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Detail label="CNAE principal" value={data.cnae_fiscal} />
            <Detail label="Município / UF" value={`${data.municipio} / ${data.uf}`} />
            <Detail label="Código IBGE" value={data.codigo_municipio} />
            <Detail label="Endereço" value={address} />
            <Detail label="CEP" value={data.cep} />
            <Detail label="Complemento" value={data.complemento} />
          </dl>
          <p className="text-xs text-muted-foreground">
            Confira os dados com a Receita Federal antes de usá-los. A consulta é informativa e não
            salva nem atualiza o estabelecimento.
          </p>
        </div>
      )}
    </section>
  );
}
