"use client";

import { useState, useTransition } from "react";
import { descartarContato, vincularContato } from "@/app/crm/actions";
import { alerta, botao, botaoSecundario, campo, foco } from "./estilos";

type Cliente = { id: string; nome: string; email: string };

export default function ContatoRecebidoAcoes({
  id,
  nome,
  mesmoEmail,
  clientes,
}: {
  id: string;
  nome: string;
  mesmoEmail?: Cliente;
  clientes: Cliente[];
}) {
  const [escolhido, setEscolhido] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, iniciar] = useTransition();

  const executar = (acao: () => Promise<{ erro?: string }>) => {
    setErro("");
    iniciar(async () => {
      const resultado = await acao();
      if (resultado.erro) setErro(resultado.erro);
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={salvando}
          onClick={() => executar(() => vincularContato(id, mesmoEmail?.id ?? null))}
          className={botao}
        >
          {mesmoEmail ? `Vincular a ${mesmoEmail.nome}` : "Criar cliente"}
        </button>
        <button
          type="button"
          disabled={salvando}
          onClick={() => {
            if (window.confirm(`Descartar o contato de ${nome}?`)) {
              executar(() => descartarContato(id));
            }
          }}
          className={`rounded px-2 py-2 text-sm font-semibold text-red-800 hover:underline disabled:opacity-70 ${foco}`}
        >
          Descartar
        </button>
      </div>

      {clientes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={`Vincular o contato de ${nome} a outro cliente`}
            value={escolhido}
            onChange={(evento) => setEscolhido(evento.target.value)}
            className={`${campo} !mt-0 !w-auto max-w-full !py-2 !text-sm`}
          >
            <option value="">Vincular a outro cliente...</option>
            {clientes.map((cliente) => (
              <option key={cliente.id} value={cliente.id}>
                {cliente.nome} ({cliente.email})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={salvando || !escolhido}
            onClick={() => executar(() => vincularContato(id, escolhido))}
            className={botaoSecundario}
          >
            Vincular
          </button>
        </div>
      )}

      {erro && (
        <p role="alert" className={alerta}>
          {erro}
        </p>
      )}
    </div>
  );
}
