import type { SupabaseClient } from "@supabase/supabase-js";
import { formatarDataHora } from "@/lib/formatos";
import ContatoRecebidoAcoes from "./ContatoRecebidoAcoes";
import { alerta } from "./estilos";

const LIMITE = 20;

// Contatos do formulário do site aguardando a equipe. Nada entra no cadastro ou no
// histórico de um cliente sem passar por aqui.
export default async function ContatosRecebidos({
  supabase,
}: {
  supabase: SupabaseClient;
}) {
  const { data: contatos, error, count } = await supabase
    .from("contatos_recebidos")
    .select("id, nome, email, telefone, especialidade, mensagem, created_at", {
      count: "exact",
    })
    .eq("status", "pendente")
    .order("created_at", { ascending: false })
    .limit(LIMITE);

  if (error) {
    return (
      <p role="alert" className={`mt-6 ${alerta}`}>
        Não foi possível carregar os contatos recebidos pelo site.
      </p>
    );
  }

  if (!contatos.length) return null;

  // A lista geral é cortada no limite de linhas da API, por isso quem tem o mesmo e-mail
  // de um contato é buscado à parte. Aspas e barras quebrariam o filtro.
  const emails = contatos
    .map((contato) => contato.email)
    .filter((email) => !/["\\]/.test(email));

  const [{ data: mesmos }, { data: clientes }] = await Promise.all([
    supabase.from("clientes").select("id, nome, email").in("email", emails),
    supabase.from("clientes").select("id, nome, email").order("nome"),
  ]);

  return (
    <section
      aria-labelledby="titulo-recebidos"
      className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5"
    >
      <h2 id="titulo-recebidos" className="text-lg font-bold text-slate-900">
        Contatos recebidos pelo site ({count})
      </h2>
      <p className="mt-1 text-sm text-slate-700">
        Os dados foram informados pelo visitante e não são verificados. Confirme que é a
        mesma pessoa antes de vincular.
      </p>

      <ul className="mt-4 space-y-3">
        {contatos.map((contato) => (
          <li
            key={contato.id}
            className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2"
          >
            <div className="min-w-0 text-sm text-slate-700">
              <p className="break-words font-semibold text-slate-900">{contato.nome}</p>
              <p className="break-words">
                {contato.email} · {contato.telefone}
              </p>
              <p>
                {contato.especialidade ?? "Sem especialidade"} ·{" "}
                {formatarDataHora(contato.created_at)}
              </p>
              {contato.mensagem && (
                <p className="mt-2 whitespace-pre-wrap break-words">{contato.mensagem}</p>
              )}
            </div>
            <ContatoRecebidoAcoes
              id={contato.id}
              nome={contato.nome}
              mesmoEmail={mesmos?.find((cliente) => cliente.email === contato.email)}
              clientes={clientes ?? []}
            />
          </li>
        ))}
      </ul>

      {(count ?? 0) > LIMITE && (
        <p className="mt-3 text-sm text-slate-700">
          Mostrando os {LIMITE} mais recentes. Os demais aparecem à medida que estes forem
          tratados.
        </p>
      )}
    </section>
  );
}
