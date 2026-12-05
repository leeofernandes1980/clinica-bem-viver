// Monta as imagens 16:9 (1920×1080) do portfólio a partir dos prints de docs/portfolio/prints.
// Uso, depois de capturar-prints.mjs:
//   node scripts/portfolio/montar-imagens.mjs
// Cada imagem é uma página HTML com a fonte e as cores do site, fotografada pelo Playwright.

import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const RAIZ = new URL("../../", import.meta.url);
const PRINTS = new URL("docs/portfolio/prints/", RAIZ);
const SAIDA = new URL("docs/portfolio/", RAIZ);
const LIMITE_BYTES = 4 * 1024 * 1024;

const COR = { primaria: "#1A6B5A", escura: "#145546", clara: "#F0FDF4", texto: "#0f172a", suave: "#475569" };

const dataUri = async (url, tipo) => `data:${tipo};base64,${(await readFile(url)).toString("base64")}`;
const print = (nome) => dataUri(new URL(`${nome}.png`, PRINTS), "image/png");
const fonte = await dataUri(new URL("app/fonts/GeistVF.woff", RAIZ), "font/woff");

const CORACAO = `<svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true">
  <path fill="${COR.primaria}" d="M12 21s-7.5-4.6-9.6-9.3C.8 8.1 3 4 6.9 4c2.1 0 3.6 1.1 5.1 2.9C13.5 5.1 15 4 17.1 4 21 4 23.2 8.1 21.6 11.7 19.5 16.4 12 21 12 21z"/>
  <path fill="#fff" d="M11 8.5h2v3h3v2h-3v3h-2v-3H8v-2h3z"/></svg>`;

const base = (conteudo) => `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><style>
@font-face { font-family: Geist; src: url(${fonte}) format("woff"); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; }
body { width: 1920px; height: 1080px; overflow: hidden; font-family: Geist, system-ui, sans-serif; color: ${COR.texto};
  background: radial-gradient(1200px 700px at 85% 10%, #ffffff 0%, transparent 60%),
              linear-gradient(135deg, ${COR.clara} 0%, #dcfce7 100%); position: relative; }
.marca { display: flex; align-items: center; gap: 14px; font-size: 30px; font-weight: 700; color: ${COR.primaria}; }
h1 { font-size: 76px; line-height: 1.04; letter-spacing: -0.03em; font-weight: 800; }
h2 { font-size: 58px; line-height: 1.08; letter-spacing: -0.025em; font-weight: 800; }
.sub { font-size: 30px; line-height: 1.35; color: ${COR.suave}; }
.tags { display: flex; flex-wrap: wrap; gap: 12px; }
.tag { font-size: 20px; font-weight: 600; color: ${COR.escura}; background: #fff; border: 2px solid #bbf7d0; border-radius: 999px; padding: 8px 18px; }
.janela { background: #fff; border-radius: 22px; overflow: hidden; box-shadow: 0 30px 80px -20px rgba(20,85,70,.35), 0 0 0 1px rgba(15,23,42,.06); }
.janela .barra { height: 40px; background: #f1f5f9; display: flex; align-items: center; gap: 9px; padding: 0 18px; border-bottom: 1px solid #e2e8f0; }
.janela .barra i { width: 13px; height: 13px; border-radius: 50%; background: #cbd5e1; display: block; }
.janela img { display: block; width: 100%; }
.celular { background: #0f172a; border-radius: 52px; padding: 14px; box-shadow: 0 40px 90px -20px rgba(15,23,42,.5); }
.celular img { display: block; width: 100%; border-radius: 40px; }
.cartao { border-radius: 20px; overflow: hidden; box-shadow: 0 30px 70px -18px rgba(20,85,70,.4), 0 0 0 1px rgba(15,23,42,.06); background: #fff; }
.cartao img { display: block; width: 100%; }
.rodape { position: absolute; left: 96px; bottom: 44px; font-size: 19px; color: ${COR.suave}; }
.abs { position: absolute; }
</style></head><body>${conteudo}<p class="rodape">Projeto de portfólio · clínica e dados fictícios</p></body></html>`;

// altura opcional: corta o print por baixo para não invadir o rodapé
const janela = (src, estilo, altura) =>
  `<div class="janela abs" style="${estilo}${altura ? `; height:${altura}px` : ""}"><div class="barra"><i></i><i></i><i></i></div><img src="${src}"></div>`;

const IMAGENS = {
  capa: async () =>
    base(`
    <div class="abs" style="left:96px; top:210px; width:640px; display:flex; flex-direction:column; gap:34px">
      <div class="marca">${CORACAO} Clínica Bem Viver</div>
      <h1>Site, CRM e área do cliente para clínicas</h1>
      <p class="sub">Agendamento, histórico do paciente e exames em PDF, num só sistema.</p>
      <div class="tags"><span class="tag">Next.js</span><span class="tag">Supabase</span><span class="tag">TypeScript</span><span class="tag">Tailwind</span></div>
    </div>
    ${janela(await print("site-desktop"), "left:800px; top:170px; width:1000px")}
    <div class="celular abs" style="left:1500px; top:320px; width:330px"><img src="${await print("site-celular")}"></div>`),

  crm: async () =>
    base(`
    <div class="abs" style="left:96px; top:84px; width:1700px">
      <h2>CRM com agendamento e mensagens prontas</h2>
      <p class="sub" style="margin-top:14px">Funil por status, ficha com histórico e consultas no horário de Manaus.</p>
    </div>
    ${janela(await print("crm-lista"), "left:96px; top:270px; width:1150px", 690)}
    <div class="cartao abs" style="left:1300px; top:270px; width:520px"><img src="${await print("crm-agendamento")}"></div>`),

  "area-do-cliente": async () =>
    base(`
    <div class="abs" style="left:96px; top:84px; width:1700px">
      <h2>Área do cliente com consultas e exames</h2>
      <p class="sub" style="margin-top:14px">Acesso por link no e-mail, sem senha. Cada paciente vê só os próprios dados.</p>
    </div>
    ${janela(await print("area-cliente"), "left:96px; top:270px; width:1150px", 690)}
    <div class="celular abs" style="left:1390px; top:240px; width:360px"><img src="${await print("area-cliente-celular")}"></div>`),

  seguranca: async () => {
    const ator = (titulo, texto) => `<div style="background:#fff; border-radius:20px; padding:26px 30px; box-shadow:0 14px 40px -16px rgba(20,85,70,.35); border:2px solid #bbf7d0">
        <div style="font-size:30px; font-weight:700">${titulo}</div><div style="font-size:22px; color:${COR.suave}; margin-top:8px; line-height:1.35">${texto}</div></div>`;
    const regra = (texto) => `<li style="display:flex; gap:16px; align-items:flex-start; font-size:25px; line-height:1.35">
        <span style="flex:none; width:30px; height:30px; border-radius:50%; background:${COR.primaria}; color:#fff; font-size:19px; font-weight:700; display:grid; place-items:center; margin-top:2px">✓</span>${texto}</li>`;
    const seta = `<svg width="90" height="28" viewBox="0 0 90 28" style="display:block"><path d="M0 14h78" stroke="${COR.primaria}" stroke-width="4"/><path d="M70 4l16 10-16 10" fill="none" stroke="${COR.primaria}" stroke-width="4"/></svg>`;
    return base(`
    <div class="abs" style="left:96px; top:84px; width:1700px">
      <h2>Permissões no banco, não só na tela</h2>
      <p class="sub" style="margin-top:14px">Row Level Security do Postgres: as regras valem mesmo para quem tenta acessar a API diretamente.</p>
    </div>
    <div class="abs" style="left:96px; top:360px; width:430px; display:flex; flex-direction:column; gap:28px">
      ${ator("Visitante do site", "Envia o formulário de contato")}
      ${ator("Paciente", "Entra por link no e-mail confirmado")}
      ${ator("Equipe", "Administradores cadastrados")}
    </div>
    <div class="abs" style="left:560px; top:411px; display:flex; flex-direction:column; gap:132px">${seta}${seta}${seta}</div>
    <div class="abs" style="left:690px; top:340px; width:1134px; background:${COR.primaria}; color:#fff; border-radius:28px; padding:40px 48px; box-shadow:0 30px 80px -20px rgba(20,85,70,.5)">
      <div style="font-size:34px; font-weight:800">Supabase · Postgres com RLS</div>
      <ul style="list-style:none; padding:0; margin-top:28px; display:flex; flex-direction:column; gap:22px; background:#fff; color:${COR.texto}; border-radius:20px; padding:34px 36px">
        ${regra("O formulário público cria contatos novos, mas nunca altera um cliente existente")}
        ${regra("O paciente só lê as próprias consultas e os próprios exames publicados")}
        ${regra("Só um e-mail confirmado dá acesso aos dados do paciente")}
        ${regra("A equipe gerencia clientes, consultas, histórico e exames")}
        ${regra("PDFs privados, abertos por links que expiram em 60 segundos")}
      </ul>
    </div>`);
  },
};

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  for (const [nome, montar] of Object.entries(IMAGENS)) {
    await page.setContent(await montar(), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const caminho = fileURLToPath(new URL(`${nome}.png`, SAIDA));
    await page.screenshot({ path: caminho });
    const { size } = await stat(caminho);
    const mb = (size / 1024 / 1024).toFixed(2);
    if (size > LIMITE_BYTES) throw new Error(`${nome}.png tem ${mb} MB, acima de 4 MB.`);
    console.log(`ok: ${nome}.png (${mb} MB)`);
  }
} finally {
  await browser.close();
}
