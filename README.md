# Clínica Bem Viver

Modelo de site com CRM e área do cliente para clínicas e consultórios. A **clínica é fictícia** e todos os dados são de demonstração: o projeto serve para mostrar o que um negócio sem site, ou sem um sistema de agendamento adequado, pode ter.

**Demonstração:** [clinica-bem-viver.vercel.app](https://clinica-bem-viver.vercel.app). O site público é aberto; o acesso de demonstração ao CRM e à área do cliente é fornecido **sob solicitação**.

## Galeria

![Site público no desktop e no celular](docs/portfolio/capa.png)

![CRM com lista de clientes e agendamento de consultas](docs/portfolio/crm.png)

![Área do cliente com próximas consultas e exames](docs/portfolio/area-do-cliente.png)

![Permissões no banco de dados com Row Level Security](docs/portfolio/seguranca.png)

Todas as telas usam dados fictícios.

## O que o sistema faz

**Site público**
- Página responsiva com especialidades, passo a passo, equipe e depoimentos ilustrativos
- Botões de WhatsApp e formulário de contato
- Cada contato enviado entra automaticamente no CRM e gera um aviso por e-mail

**CRM da equipe (`/crm`)**
- Lista de clientes com busca e filtros por status
- Cadastro manual e edição de dados
- Mensagens prontas e editáveis para WhatsApp e e-mail
- Agendamento e remarcação de consultas, no horário de Manaus
- Histórico de cada cliente, com anotações
- Envio de exames em PDF, com publicação controlada pela equipe

**Área do cliente (`/minha-area`)**
- Acesso por link enviado ao e-mail, sem senha (contas com senha cadastrada, como a paciente da demonstração, também podem entrar pelo formulário de senha)
- Próximas consultas, consultas anteriores e resultados de exames
- Busca por data, especialidade, profissional ou exame

## Segurança

As permissões ficam no banco de dados, por meio de Row Level Security, e valem mesmo que alguém tente acessar os dados sem passar pelas telas:

- O cliente só lê as próprias consultas e os próprios exames publicados
- Só um e-mail confirmado dá acesso aos dados
- Os PDFs ficam em área privada e abrem por links que expiram em 60 segundos
- O formulário público cria contatos novos, mas nunca altera um cliente existente

## Tecnologias

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Supabase (Postgres, autenticação e armazenamento), Formspree e Vercel.

## Como rodar

1. Crie um projeto no [Supabase](https://supabase.com) e aplique as migrações de `supabase/migrations`.
2. Copie `.env.example` para `.env.local` e preencha os valores. Nunca coloque a chave `service_role` em variáveis `NEXT_PUBLIC_`.
3. Instale as dependências e inicie o site:

```bash
npm install
npm run dev
```

4. Crie um usuário no painel do Supabase e torne-o administrador com o SQL abaixo:

```sql
insert into public.administradores (user_id)
select id from auth.users where email = 'seu-email@exemplo.com';
```

5. Para carregar clientes, consultas e exames fictícios, com datas relativas a hoje:

```bash
npm run demo:seed
```

A rotina `.github/workflows/demo-diaria.yml` repete esse comando todo dia, para manter as datas atuais e o banco ativo. Ela usa os segredos do repositório e só recria os clientes fictícios listados no script.

6. Para refazer os prints e as imagens da galeria (o Playwright não é dependência do projeto; `--no-save` não altera o `package.json`):

```bash
npm install --no-save playwright && npx playwright install chromium
node --env-file=.env.local scripts/portfolio/capturar-prints.mjs
node scripts/portfolio/montar-imagens.mjs
```

A captura troca os e-mails de demonstração por endereços fictícios antes de cada print e é interrompida se algum dado real continuar na tela.

## Qualidade

`npm run lint` e `npm run build` passam sem avisos. O projeto ainda não tem testes automatizados.

## Antes de usar com uma clínica real

Este projeto é uma demonstração. Para receber dados reais de pacientes, ainda é preciso:

- Tratar a LGPD com orientação jurídica: exames são dados sensíveis e exigem base legal, registro de acessos e prazo de guarda
- Conferir as regras do conselho profissional sobre publicidade e depoimentos
- Limitar a quantidade de envios do formulário público, contra spam
- Usar um serviço de e-mail próprio, porque o envio padrão do Supabase tem limite baixo e só atende contas autorizadas
- Contratar planos adequados: o uso comercial exige sair do plano gratuito da Vercel, e o Supabase gratuito não tem backup automático
- Desativar a rotina diária de dados de demonstração
- Remover o `noindex` de `app/layout.tsx`, o aviso de clínica fictícia do rodapé e o aviso de demonstração do formulário
- Trocar o número fictício de WhatsApp em `lib/constants.ts` pelo número da clínica

## Licença

[MIT](LICENSE) © 2026 Izael Alencar Fernandes (Leeo)
