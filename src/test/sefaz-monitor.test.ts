import { describe, expect, it } from "vitest";
import {
  authorizerLabel,
  evaluateContingencyRisk,
  FEDERATIVE_UNITS,
  getStateRouting,
  parseOfficialAvailabilityHtml,
  type HealthStatus,
  type SefazServiceCheck,
} from "@/features/workspace/sefaz-monitor";

const serviceCheck = (
  authorization: HealthStatus | null,
  returnAuthorization: HealthStatus | null,
  protocolQuery: HealthStatus | null,
  contingencyAuthorizationStatus: HealthStatus | null,
  sourceAvailable = true,
  latencyMs: number | null = null,
): SefazServiceCheck => ({
  sourceAvailable,
  latencyMs,
  services: {
    autorizacao: { status: authorization, cStat: null },
    ret_autorizacao: { status: returnAuthorization, cStat: null },
    consulta_protocolo: { status: protocolQuery, cStat: null },
    status_servico: { status: "operacional", cStat: null },
  },
  contingencyAuthorizationStatus,
});

describe("SEFAZ routing matrix", () => {
  it("resolves an authorizer and contingency route for all 27 UFs", () => {
    expect(FEDERATIVE_UNITS).toHaveLength(27);
    for (const uf of FEDERATIVE_UNITS) {
      const stateRouting = getStateRouting(uf);
      expect(stateRouting.defaultAuthorizer).toBeTruthy();
      expect(["SVC-AN", "SVC-RS"]).toContain(stateRouting.contingencyAuthorizer);
    }
  });

  it("matches the SVC-AN and SVC-RS coverage published by the official monitor", () => {
    const ownAuthorizerStates = ["AM", "BA", "GO", "MG", "MS", "MT", "PE", "PR", "RS", "SP"];
    for (const uf of ownAuthorizerStates) {
      expect(getStateRouting(uf).defaultAuthorizer).toBe(uf);
    }
    expect(getStateRouting("MA").defaultAuthorizer).toBe("SVAN");
    expect(getStateRouting("PA").defaultAuthorizer).toBe("SVRS");

    const svcAnStates = [
      "AC",
      "AL",
      "AP",
      "CE",
      "DF",
      "ES",
      "MG",
      "PA",
      "PB",
      "PI",
      "RJ",
      "RN",
      "RO",
      "RR",
      "RS",
      "SC",
      "SE",
      "SP",
      "TO",
    ];
    const svcRsStates = ["AM", "BA", "GO", "MA", "MS", "MT", "PE", "PR"];

    expect(svcAnStates.every((uf) => getStateRouting(uf).contingencyAuthorizer === "SVC-AN")).toBe(
      true,
    );
    expect(svcRsStates.every((uf) => getStateRouting(uf).contingencyAuthorizer === "SVC-RS")).toBe(
      true,
    );
    expect(authorizerLabel("SVRS")).toBe("SVRS");
    expect(authorizerLabel("SP")).toBe("SEFAZ-SP");
  });
});

describe("contingency risk recommendation", () => {
  it("does not recommend contingency for elevated latency or instability alone", () => {
    const result = evaluateContingencyRisk(
      "SP",
      serviceCheck("instavel", "operacional", "operacional", "operacional", true, 12_000),
    );

    expect(result.advice).toBe("AGUARDAR_FILA");
    expect(
      evaluateContingencyRisk(
        "SP",
        serviceCheck("operacional", "operacional", "operacional", "operacional", true, 12_000),
      ).advice,
    ).toBe("NORMAL");
  });

  it("requires confirmed origin failure and operational return, protocol, and SVC services", () => {
    expect(
      evaluateContingencyRisk(
        "SP",
        serviceCheck("indisponivel", "operacional", "operacional", "operacional"),
      ).advice,
    ).toBe("ATIVAR_CONTINGENCIA");

    expect(
      evaluateContingencyRisk(
        "SP",
        serviceCheck("indisponivel", "instavel", "operacional", "operacional"),
      ).advice,
    ).toBe("AGUARDAR_FILA");

    expect(
      evaluateContingencyRisk(
        "SP",
        serviceCheck("indisponivel", "operacional", "operacional", null),
      ).advice,
    ).toBe("AGUARDAR_FILA");
  });

  it("never recommends contingency when the official monitor could not be read", () => {
    expect(
      evaluateContingencyRisk(
        "SP",
        serviceCheck("indisponivel", "operacional", "operacional", "operacional", false),
      ).advice,
    ).toBe("AGUARDAR_FILA");
  });
});

describe("official portal parser", () => {
  it("maps portal indicators without inventing cStat values", () => {
    const codes = new Set(
      FEDERATIVE_UNITS.flatMap((uf) => {
        const state = getStateRouting(uf);
        return [state.defaultAuthorizer, state.contingencyAuthorizer];
      }),
    );
    const rows = [...codes]
      .map((code) => {
        return `<tr><td>${code}</td><td><img src="imagens/bola_verde_P.png"></td><td><img src="imagens/bola_amarela_P.png"></td><td><img src="imagens/bola_verde_P.png"></td><td><img src="imagens/bola_vermelha_P.png"></td><td><img src="imagens/bola_verde_P.png"></td></tr>`;
      })
      .join("");
    const html = `<table id="ctl00_ContentPlaceHolder1_gdvDisponibilidade2"><tr><th>Autorizador</th><th>Autorização4</th><th>Retorno</th><th>Inutilização</th><th>Consulta protocolo</th><th>Status serviço</th></tr>${rows}</table><span>Última Verificação: 10/12/2026 14:30:00</span>`;

    const feed = parseOfficialAvailabilityHtml(html);

    expect(feed.authorizers.get("SP")?.services.autorizacao).toEqual({
      status: "operacional",
      cStat: null,
    });
    expect(feed.authorizers.get("SP")?.services.ret_autorizacao.status).toBe("instavel");
    expect(feed.authorizers.get("SP")?.services.consulta_protocolo.status).toBe("indisponivel");
    expect(feed.authorizers.get("SP")?.services.status_servico.status).toBe("operacional");
    expect(feed.lastVerification).toBe("10/12/2026 14:30:00");
  });
});
