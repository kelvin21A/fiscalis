import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getSefazStatus, type SefazStatusResponse } from "./sefaz.functions";
import { isFederativeUnit } from "./sefaz-monitor";

export function useSefazStatus(
  uf: string | null | undefined,
  documentType: "nfe" | "nfce" = "nfe",
) {
  const queryStatus = useServerFn(getSefazStatus);
  const [result, setResult] = useState<SefazStatusResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!uf || !isFederativeUnit(uf.toUpperCase())) {
      setResult(null);
      setError("");
      return;
    }

    setLoading(true);
    try {
      const current = await queryStatus({
        data: { uf: uf.toUpperCase(), documentType },
      });
      setResult(current);
      setError("");
    } catch (requestError) {
      setResult(null);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Não foi possível consultar o monitor oficial.",
      );
    } finally {
      setLoading(false);
    }
  }, [documentType, queryStatus, uf]);

  useEffect(() => {
    void refresh();
    if (!uf || !isFederativeUnit(uf.toUpperCase())) return;
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => window.clearInterval(timer);
  }, [refresh, uf]);

  return { result, error, loading, refresh };
}
