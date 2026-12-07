-- O formulário público deixa de escrever em clientes e no histórico. Todo contato do
-- site entra em "contatos recebidos", e a equipe decide se cria o cliente, vincula a
-- um existente ou descarta.

create table public.contatos_recebidos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 1 and 200),
  email text not null check (
    char_length(email) <= 254
    and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and email = lower(email)
  ),
  telefone text not null check (char_length(telefone) between 1 and 30),
  especialidade text check (char_length(especialidade) <= 100),
  mensagem text check (char_length(mensagem) <= 2000),
  status text not null default 'pendente'
    check (status in ('pendente', 'vinculado', 'descartado')),
  cliente_id uuid references public.clientes (id) on delete cascade,
  atendido_em timestamptz,
  created_at timestamptz not null default now()
);

create index contatos_recebidos_email_idx on public.contatos_recebidos (email, created_at);
create index contatos_recebidos_data_idx on public.contatos_recebidos (created_at);

-- Quem insere é só a função registrar_contato; a equipe lê e atualiza.
revoke all on public.contatos_recebidos from public, anon, authenticated;
grant select, update, delete on public.contatos_recebidos to authenticated;

alter table public.contatos_recebidos enable row level security;

create policy "admin acessa contatos recebidos" on public.contatos_recebidos
  for all to authenticated
  using (public.e_admin()) with check (public.e_admin());

-- Mesma assinatura de antes, para o site publicado continuar funcionando.
-- Limites: 3 envios por e-mail e 60 no total a cada hora.
create or replace function public.registrar_contato(
  p_nome text,
  p_email text,
  p_telefone text,
  p_especialidade text default null,
  p_mensagem text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome text := trim(p_nome);
  v_email text := lower(trim(p_email));
  v_telefone text := trim(p_telefone);
  v_especialidade text := nullif(trim(p_especialidade), '');
  v_mensagem text := nullif(trim(p_mensagem), '');
  v_desde timestamptz := now() - interval '1 hour';
begin
  if coalesce(char_length(v_nome), 0) not between 1 and 200
    or coalesce(char_length(v_email), 0) not between 1 and 254
    or coalesce(char_length(v_telefone), 0) not between 1 and 30
    or char_length(v_especialidade) > 100
    or char_length(v_mensagem) > 2000
  then
    raise exception 'dados_invalidos' using errcode = '22023';
  end if;

  -- Um envio por vez, para chamadas simultâneas não furarem os limites.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('public.registrar_contato'));

  if (select count(*) from public.contatos_recebidos
        where email = v_email and created_at > v_desde) >= 3
    or (select count(*) from public.contatos_recebidos
        where created_at > v_desde) >= 60
  then
    raise exception 'limite_de_envios';
  end if;

  insert into public.contatos_recebidos (nome, email, telefone, especialidade, mensagem)
  values (v_nome, v_email, v_telefone, v_especialidade, v_mensagem);
end;
$$;

revoke all on function public.registrar_contato(text, text, text, text, text) from public;
grant execute on function public.registrar_contato(text, text, text, text, text) to anon, authenticated;

-- Ação da equipe: vincula um contato pendente a um cliente, ou cria o cliente quando
-- p_cliente não é informado. Roda com as permissões de quem chama (RLS vale).
create function public.vincular_contato(p_contato uuid, p_cliente uuid default null)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_contato public.contatos_recebidos;
  v_cliente_id uuid := p_cliente;
begin
  if not public.e_admin() then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;

  select * into v_contato
  from public.contatos_recebidos
  where id = p_contato and status = 'pendente'
  for update;

  if not found then
    raise exception 'contato_indisponivel';
  end if;

  if v_cliente_id is null then
    insert into public.clientes (nome, email, telefone, especialidade, origem)
    values (v_contato.nome, v_contato.email, v_contato.telefone, v_contato.especialidade, 'site')
    returning id into v_cliente_id;
  end if;

  insert into public.interacoes (cliente_id, canal, descricao)
  values (
    v_cliente_id,
    'site',
    format(
      E'Contato pelo site em %s\nNome informado: %s\nE-mail informado: %s\nTelefone informado: %s\nEspecialidade: %s\nMensagem: %s',
      to_char(v_contato.created_at at time zone 'America/Manaus', 'DD/MM/YYYY HH24:MI'),
      v_contato.nome, v_contato.email, v_contato.telefone,
      coalesce(v_contato.especialidade, '-'), coalesce(v_contato.mensagem, '-')
    )
  );

  update public.contatos_recebidos
  set status = 'vinculado', cliente_id = v_cliente_id, atendido_em = now()
  where id = v_contato.id;

  return v_cliente_id;
end;
$$;

revoke all on function public.vincular_contato(uuid, uuid) from public, anon;
grant execute on function public.vincular_contato(uuid, uuid) to authenticated;
