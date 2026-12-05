// Captura os prints da demonstração para o portfólio.
// Uso (o Playwright não é dependência do projeto; --no-save não altera o package.json):
//   npm install --no-save playwright && npx playwright install chromium
//   node --env-file=.env.local scripts/portfolio/capturar-prints.mjs
// Opcional: BASE_URL=http://localhost:3000 para capturar uma instância local.
//
// Os e-mails de demonstração e o número de WhatsApp vêm de variáveis de ambiente e podem ser
// contas reais. Antes de cada captura o script os troca na página por valores fictícios e
// interrompe se algum deles continuar visível.

import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const BASE = (process.env.BASE_URL ?? "https://clinica-bem-viver.vercel.app").replace(/\/$/, "");
const SAIDA = new URL("../../docs/portfolio/prints/", import.meta.url);
const { DEMO_ADMIN_EMAIL, DEMO_ADMIN_SENHA, DEMO_PACIENTE_EMAIL, DEMO_PACIENTE_SENHA } = process.env;

if (!DEMO_ADMIN_EMAIL || !DEMO_ADMIN_SENHA || !DEMO_PACIENTE_EMAIL || !DEMO_PACIENTE_SENHA) {
  console.error("Defina DEMO_ADMIN_EMAIL, DEMO_ADMIN_SENHA, DEMO_PACIENTE_EMAIL e DEMO_PACIENTE_SENHA.");
  process.exit(1);
}

const zap = process.env.NEXT_PUBLIC_WHATSAPP_NUMERO ?? "";
const TROCAS = [
  [DEMO_ADMIN_EMAIL, "equipe@clinica-ficticia.example"],
  [DEMO_PACIENTE_EMAIL, "ana.ficticia@example.com"],
  ...(zap
    ? [
        [zap.replace(/^55(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3"), "(92) 90000-0000"],
        [zap, "5592900000000"],
      ]
    : []),
].filter(([real]) => real);

async function mascarar(page) {
  const vazou = await page.evaluate((trocas) => {
    const trocar = (texto) =>
      trocas.reduce((t, [real, falso]) => t.split(real).join(falso).split(real.toLowerCase()).join(falso), texto);
    const andar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (andar.nextNode()) andar.currentNode.nodeValue = trocar(andar.currentNode.nodeValue);
    for (const el of document.querySelectorAll("input, textarea")) el.value = trocar(el.value);
    for (const el of document.querySelectorAll("*")) {
      for (const attr of ["href", "title", "aria-label", "placeholder", "value"]) {
        const v = el.getAttribute(attr);
        if (v) el.setAttribute(attr, trocar(v));
      }
    }
    const html = document.documentElement.outerHTML.toLowerCase();
    const valores = [...document.querySelectorAll("input, textarea")].map((e) => e.value.toLowerCase()).join(" ");
    return trocas.some(([real]) => html.includes(real.toLowerCase()) || valores.includes(real.toLowerCase()));
  }, TROCAS);
  if (vazou) throw new Error(`Dado real ainda visível em ${page.url()}; captura interrompida.`);
}

async function capturar(page, nome, { elemento, ...opcoes } = {}) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await mascarar(page);
  const caminho = fileURLToPath(new URL(`${nome}.png`, SAIDA));
  await (elemento ? page.locator(elemento) : page).screenshot({ path: caminho, ...opcoes });
  console.log(`ok: ${nome}.png`);
}

const CELULAR = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

async function entrar(browser, email, senha, opcoes) {
  const contexto = await browser.newContext({ deviceScaleFactor: 1, locale: "pt-BR", ...opcoes });
  const page = await contexto.newPage();
  await page.goto(`${BASE}/login`);
  await page.fill("#equipe-email", email);
  await page.fill("#equipe-senha", senha);
  await Promise.all([page.waitForURL(/\/(crm|minha-area)/), page.click("form:has(#equipe-senha) button[type=submit]")]);
  return page;
}

await mkdir(SAIDA, { recursive: true });
const browser = await chromium.launch({ args: ["--lang=pt-BR"] });

try {
  // Site público
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await desktop.goto(BASE);
  await capturar(desktop, "site-desktop");

  const celular = await browser.newContext({ ...CELULAR, locale: "pt-BR" });
  const pCelular = await celular.newPage();
  await pCelular.goto(BASE);
  await capturar(pCelular, "site-celular");

  // CRM
  const crm = await entrar(browser, DEMO_ADMIN_EMAIL, DEMO_ADMIN_SENHA, { viewport: { width: 1440, height: 900 } });
  await crm.goto(`${BASE}/crm`);
  await capturar(crm, "crm-lista");
  await crm.getByRole("link", { name: /Ana Rocha/ }).first().click();
  await crm.waitForURL(/\/crm\/clientes\//);
  await capturar(crm, "crm-ficha");
  await capturar(crm, "crm-agendamento", { elemento: "section:has(#titulo-consultas)" });
  await capturar(crm, "crm-historico", { elemento: "section:has(#titulo-historico)" });

  // Área do cliente
  const area = await entrar(browser, DEMO_PACIENTE_EMAIL, DEMO_PACIENTE_SENHA, { viewport: { width: 1440, height: 900 } });
  await area.goto(`${BASE}/minha-area`);
  await capturar(area, "area-cliente");

  const areaCelular = await entrar(browser, DEMO_PACIENTE_EMAIL, DEMO_PACIENTE_SENHA, CELULAR);
  await areaCelular.goto(`${BASE}/minha-area`);
  await capturar(areaCelular, "area-cliente-celular");
} finally {
  await browser.close();
}
