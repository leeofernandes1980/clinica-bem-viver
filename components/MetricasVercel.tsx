"use client";

import { Analytics } from "@vercel/analytics/next";

// Vercel Web Analytics nao usa cookies nem identifica a pessoa. Areas
// autenticadas (CRM, area do paciente, exames, login) sao descartadas antes
// do envio: so o site publico entra nas metricas.
const PREFIXOS_PRIVADOS = ["/crm", "/minha-area", "/exames", "/login", "/auth"];

function descartarAreaPrivada<T extends { url: string }>(evento: T): T | null {
  try {
    const { pathname } = new URL(evento.url);
    const privada = PREFIXOS_PRIVADOS.some(
      (prefixo) => pathname === prefixo || pathname.startsWith(`${prefixo}/`)
    );
    return privada ? null : evento;
  } catch {
    return null;
  }
}

export default function MetricasVercel() {
  return <Analytics beforeSend={descartarAreaPrivada} />;
}
