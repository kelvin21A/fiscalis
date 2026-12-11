import { useMemo } from "react";
import { AlertTriangle, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { getTaxProfileForNcm, searchNcm } from "./ncm-engine";

function isEightDigitNcm(value: string): boolean {
  return /^\d{8}$/.test(value.replace(/[.\s]/g, ""));
}

export function NcmLookupPanel({
  term,
  onTermChange,
}: {
  term: string;
  onTermChange: (term: string) => void;
}) {
  const results = useMemo(() => searchNcm(term), [term]);
  const normalizedTerm = term.replace(/[.\s]/g, "");
  const exactProfile = isEightDigitNcm(term) ? getTaxProfileForNcm(normalizedTerm) : null;

  return (
    <section className="data-section space-y-5">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Search size={18} />
          Pesquisa e inteligência tributária de NCM
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pesquise por código ou descrição para localizar famílias que exigem conferência fiscal.
        </p>
      </div>

      <label className="block">
        Código NCM ou palavra-chave
        <Input
          value={term}
          onChange={(event) => onTermChange(event.target.value)}
          placeholder="Ex.: 30049099 ou medicamentos"
          inputMode="search"
          autoComplete="off"
        />
      </label>

      <div
        role="note"
        className="flex items-start gap-3 rounded-md border border-warning/30 bg-warning-soft p-4 text-sm text-warning"
      >
        <AlertTriangle size={18} className="mt-0.5 shrink-0" />
        <p>
          Esta base é apenas uma triagem de famílias NCM. O tratamento depende da descrição legal
          exata, vigência, operação e, para ICMS-ST, da UF e legislação estadual. CEST e alíquotas
          médias IBPT não estão carregados; nenhum enquadramento ou código fiscal é afirmado
          automaticamente.
        </p>
      </div>

      {exactProfile && (
        <article className="rounded-lg border border-border p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold">Perfil preliminar · NCM {exactProfile.ncm}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {exactProfile.description ?? "Não localizado na base de triagem atual."}
              </p>
            </div>
            <span className="rounded-full bg-warning-soft px-3 py-1 text-xs text-warning">
              Conferência necessária
            </span>
          </div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-border p-3">
              <dt className="text-xs text-muted-foreground">PIS/COFINS monofásico</dt>
              <dd className="mt-1 text-sm font-medium">
                {exactProfile.monophaseStatus === "review_required"
                  ? "Possível incidência; conferir NCM legal exato"
                  : "Não avaliado nesta base"}
              </dd>
            </div>
            <div className="rounded-md border border-border p-3">
              <dt className="text-xs text-muted-foreground">ICMS-ST / CEST</dt>
              <dd className="mt-1 text-sm font-medium">
                Conferir produto, CEST e legislação da UF
              </dd>
            </div>
            <div className="rounded-md border border-border p-3">
              <dt className="text-xs text-muted-foreground">Alíquotas IBPT</dt>
              <dd className="mt-1 text-sm font-medium">Indisponíveis sem tabela de referência</dd>
            </div>
            <div className="rounded-md border border-border p-3">
              <dt className="text-xs text-muted-foreground">CEST</dt>
              <dd className="mt-1 text-sm font-medium">Não inferido</dd>
            </div>
          </dl>
          <div className="mt-4">
            <h4 className="text-sm font-semibold">
              Códigos CSOSN para avaliação, não recomendação
            </h4>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {exactProfile.csosnGuidance.map((guidance) => (
                <li key={guidance.code}>
                  CSOSN {guidance.code}: {guidance.condition}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {exactProfile.legalSources.map((source) => (
              <a
                key={source.url}
                className="text-xs text-primary underline underline-offset-4"
                href={source.url}
                target="_blank"
                rel="noreferrer"
              >
                {source.label}
              </a>
            ))}
          </div>
        </article>
      )}

      <div className="space-y-3">
        {results.map((entry) => (
          <article
            key={entry.prefix}
            className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center"
          >
            <span className="rounded bg-secondary px-3 py-2 font-mono text-sm font-semibold">
              {entry.prefix}…
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-medium">{entry.description}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {entry.possibleRegimes.includes("monofasico_pis_cofins") && (
                  <span className="rounded-full bg-warning-soft px-2.5 py-1 text-xs text-warning">
                    Possível monofásico PIS/COFINS · validar
                  </span>
                )}
                {entry.possibleRegimes.includes("icms_st") && (
                  <span className="rounded-full bg-info-soft px-2.5 py-1 text-xs text-info">
                    ICMS-ST / CEST · depende da UF
                  </span>
                )}
              </div>
            </div>
            <span className="rounded-full bg-warning-soft px-3 py-1 text-xs text-warning">
              Indicativo
            </span>
          </article>
        ))}
        {term.trim() && results.length === 0 && !exactProfile && (
          <p className="rounded-md border border-border p-4 text-sm text-muted-foreground">
            Nenhuma família NCM de triagem encontrada. Isso não significa ausência de regime
            especial; consulte a tabela oficial vigente.
          </p>
        )}
        {!term.trim() && (
          <p className="text-sm text-muted-foreground">
            Famílias incluídas para triagem: autopeças, bebidas, medicamentos, cosméticos e produtos
            de petróleo.
          </p>
        )}
      </div>
    </section>
  );
}
