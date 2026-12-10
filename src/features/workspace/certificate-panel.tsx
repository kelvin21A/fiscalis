import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validateA1Certificate } from "./certificate.functions";
import type { CertificateMetadata } from "./certificate-manager";

const MAX_PFX_BYTES = 5 * 1024 * 1024;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(new Date(value));
}

export function CertificatePanel({
  tenantId,
  organizationId,
  establishment,
  onValidated,
}: {
  tenantId: string;
  organizationId: string;
  establishment: { id: string; cnpj: string; name: string };
  onValidated?: (metadata: CertificateMetadata) => void;
}) {
  const validateCertificate = useServerFn(validateA1Certificate);
  const [file, setFile] = useState<File | null>(null);
  const [metadata, setMetadata] = useState<CertificateMetadata | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError("");
    if (!file) {
      setError("Selecione um arquivo .pfx ou .p12.");
      return;
    }
    if (file.size === 0 || file.size > MAX_PFX_BYTES) {
      setError("O certificado deve ter entre 1 byte e 5 MB.");
      return;
    }
    if (!/\.(pfx|p12)$/i.test(file.name)) {
      setError("Envie um arquivo com extensão .pfx ou .p12.");
      return;
    }

    setBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const password = String(formData.get("password") ?? "");
      const result = await validateCertificate({
        data: {
          tenantId,
          organizationId,
          establishmentId: establishment.id,
          pfxBase64: toBase64(bytes),
          password,
        },
      });
      setMetadata(result);
      onValidated?.(result);
      setFile(null);
      form.reset();
    } catch (validationError) {
      setError(
        validationError instanceof Error
          ? validationError.message
          : "Não foi possível validar o certificado.",
      );
    } finally {
      setBusy(false);
    }
  };

  const statusText =
    metadata?.status === "expired"
      ? "Expirado"
      : metadata?.status === "expiring"
        ? `A expirar em ${metadata.daysRemaining} dia(s)`
        : metadata
          ? "Válido"
          : "Sem certificado validado nesta sessão";

  return (
    <section className="data-section">
      <div className="section-head">
        <div>
          <h2>Certificado Digital A1</h2>
          <p>
            Validação temporária para {establishment.name} · CNPJ {establishment.cnpj}
          </p>
        </div>
        <span className="live-label">{metadata ? statusText : "Sem certificado"}</span>
      </div>
      <form className="form-stack" onSubmit={(event) => void onSubmit(event)}>
        <label>
          Arquivo do certificado (.pfx / .p12)
          <Input
            type="file"
            accept=".pfx,.p12,application/x-pkcs12"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setMetadata(null);
              setError("");
            }}
          />
        </label>
        <label>
          Senha do certificado
          <Input name="password" type="password" autoComplete="new-password" required />
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy || !file} className="self-start">
          {busy ? "Validando…" : "Validar certificado"}
        </Button>
      </form>
      {metadata && (
        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Titular</dt>
            <dd>{metadata.subjectCommonName || "Não informado"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Emissor</dt>
            <dd>{metadata.issuerCommonName || "Não informado"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Válido desde</dt>
            <dd>{formatDate(metadata.validFrom)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Válido até</dt>
            <dd>{formatDate(metadata.validTo)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Impressão digital SHA-256</dt>
            <dd className="break-all font-mono text-xs">{metadata.certificateFingerprint}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Certificados no arquivo</dt>
            <dd>{metadata.chainCertificateCount}</dd>
          </div>
        </dl>
      )}
      <p className="page-subtitle">
        A senha e o arquivo não são armazenados. Esta validação não substitui a conferência da
        cadeia de confiança ICP-Brasil; o status persistente requer a atualização do schema.
      </p>
    </section>
  );
}
