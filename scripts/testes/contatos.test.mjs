// Testes das regras do banco para o formulário público: npm test
// Aplica todas as migrações num Postgres em memória (PGlite), com uma imitação mínima
// dos esquemas auth e storage do Supabase. Não acessa nenhum projeto real.

import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const MIGRACOES = new URL("../../supabase/migrations/", import.meta.url);

const ADMIN = "00000000-0000-0000-0000-00000000000a";
const OUTRO = "00000000-0000-0000-0000-00000000000b";

// Como no Supabase, anon e authenticated recebem permissão em tudo que é criado em
// public. Assim os testes pegam um "revoke" esquecido.
const AMBIENTE = `
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;

  create schema auth;
  grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('teste.usuario', true), '')::uuid $$;

  create schema storage;
  create table storage.buckets (
    id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
`;

let db;

beforeEach(async () => {
  db = new PGlite();
  await db.exec(AMBIENTE);
  const migracoes = (await readdir(MIGRACOES)).filter((nome) => nome.endsWith(".sql"));
  for (const arquivo of migracoes.sort()) {
    await db.exec(await readFile(new URL(arquivo, MIGRACOES), "utf8"));
  }
  await db.exec(`
    insert into auth.users values
      ('${ADMIN}', 'equipe@example.com', now()),
      ('${OUTRO}', 'outro@example.com', now());
    insert into public.administradores (user_id) values ('${ADMIN}');
    insert into public.clientes (nome, email, telefone)
      values ('Ana Rocha', 'ana@example.com', '(92) 90000-0001');
    insert into public.interacoes (cliente_id, canal, descricao)
      select id, 'nota', 'Anotação original' from public.clientes;
  `);
});

async function como(papel, usuario, acao) {
  await db.exec(`set role ${papel}; set teste.usuario = '${usuario}';`);
  try {
    return await acao();
  } finally {
    await db.exec("reset role; set teste.usuario = '';");
  }
}

const enviar = ({
  nome = "Visitante",
  email = "novo@example.com",
  telefone = "(92) 90000-0002",
  especialidade = "Nutrição",
  mensagem = "Olá",
} = {}) =>
  como("anon", "", () =>
    db.query("select public.registrar_contato($1, $2, $3, $4, $5)", [
      nome, email, telefone, especialidade, mensagem,
    ]),
  );

const linhas = async (sql, parametros) => (await db.query(sql, parametros)).rows;
const total = async (tabela) =>
  (await linhas(`select count(*)::int as n from public.${tabela}`))[0].n;
const retrato = async () => ({
  clientes: await linhas("select * from public.clientes order by id"),
  interacoes: await linhas("select * from public.interacoes order by id"),
});

const vincular = (contato, cliente = null, usuario = ADMIN) =>
  como("authenticated", usuario, () =>
    db.query("select public.vincular_contato($1, $2) as id", [contato, cliente]),
  );
const idDoContato = async () =>
  (await linhas("select id from public.contatos_recebidos"))[0].id;

test("contato com e-mail de cliente existente não muda o cadastro nem o histórico", async () => {
  const antes = await retrato();

  await enviar({ nome: "Impostor", email: "  ANA@Example.com ", mensagem: "Troquem meu telefone" });

  assert.deepEqual(await retrato(), antes);
  const [contato] = await linhas("select * from public.contatos_recebidos");
  assert.equal(contato.email, "ana@example.com");
  assert.equal(contato.status, "pendente");
  assert.equal(contato.cliente_id, null);
});

test("e-mail novo também não cria cliente sozinho", async () => {
  const antes = await retrato();
  await enviar();
  assert.deepEqual(await retrato(), antes);
  assert.equal(await total("contatos_recebidos"), 1);
});

test("limite de 3 envios por e-mail por hora", async () => {
  for (let i = 0; i < 3; i++) await enviar();
  await assert.rejects(enviar(), /limite_de_envios/);
  await assert.rejects(enviar({ email: "NOVO@example.com" }), /limite_de_envios/);
  await enviar({ email: "diferente@example.com" });

  await db.exec("update public.contatos_recebidos set created_at = now() - interval '61 minutes'");
  await enviar();
});

test("limite de 60 envios no total por hora", async () => {
  for (let i = 0; i < 60; i++) await enviar({ email: `robo${i}@example.com` });
  await assert.rejects(enviar({ email: "robo60@example.com" }), /limite_de_envios/);
  assert.equal(await total("contatos_recebidos"), 60);
});

test("tamanho máximo e campos obrigatórios", async () => {
  const invalidos = [
    { nome: "a".repeat(201) },
    { nome: "   " },
    { nome: null },
    { email: `${"a".repeat(243)}@example.com` },
    { email: null },
    { telefone: "9".repeat(31) },
    { especialidade: "a".repeat(101) },
    { mensagem: "a".repeat(2001) },
  ];
  for (const dados of invalidos) {
    await assert.rejects(enviar(dados), /dados_invalidos/, JSON.stringify(dados).slice(0, 60));
  }
  await assert.rejects(enviar({ email: "sem-arroba" }), /check constraint/);
  assert.equal(await total("contatos_recebidos"), 0);

  await enviar({
    nome: "a".repeat(200),
    email: `${"a".repeat(242)}@example.com`,
    telefone: "9".repeat(30),
    especialidade: "a".repeat(100),
    mensagem: "a".repeat(2000),
  });
});

test("visitante e usuário comum não leem nem tratam os contatos", async () => {
  await enviar();
  const id = await idDoContato();

  await assert.rejects(
    como("anon", "", () => db.query("select * from public.contatos_recebidos")),
    /permission denied/,
  );
  await assert.rejects(
    como("anon", "", () => db.query("select public.vincular_contato($1)", [id])),
    /permission denied/,
  );
  const { rows } = await como("authenticated", OUTRO, () =>
    db.query("select * from public.contatos_recebidos"),
  );
  assert.equal(rows.length, 0);
  await assert.rejects(vincular(id, null, OUTRO), /acesso_negado/);
  await assert.rejects(
    como("authenticated", ADMIN, () =>
      db.query(
        "insert into public.contatos_recebidos (nome, email, telefone) values ('x', 'x@example.com', '1')",
      ),
    ),
    /permission denied/,
  );
});

test("a equipe vincula o contato a um cliente, uma única vez", async () => {
  await enviar({ email: "ana@example.com" });
  const id = await idDoContato();
  const [{ id: ana }] = await linhas("select id from public.clientes");

  await vincular(id, ana);

  assert.equal(await total("clientes"), 1);
  assert.equal(await total("interacoes"), 2);
  const [contato] = await linhas("select status, cliente_id from public.contatos_recebidos");
  assert.deepEqual(contato, { status: "vinculado", cliente_id: ana });
  await assert.rejects(vincular(id, ana), /contato_indisponivel/);
});

test("a equipe cria o cliente a partir de um contato novo", async () => {
  await enviar();
  const { rows } = await vincular(await idDoContato());

  const [cliente] = await linhas("select email, origem from public.clientes where id = $1", [rows[0].id]);
  assert.deepEqual(cliente, { email: "novo@example.com", origem: "site" });
});

test("criar cliente com e-mail já cadastrado falha e o contato continua pendente", async () => {
  await enviar({ email: "ana@example.com" });
  const antes = await retrato();

  await assert.rejects(vincular(await idDoContato()), /duplicate key/);

  assert.deepEqual(await retrato(), antes);
  const [contato] = await linhas("select status from public.contatos_recebidos");
  assert.equal(contato.status, "pendente");
});
