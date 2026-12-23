/**
 * End-to-end test with a simulated microphone: it synthesises plucked strings inside
 * the browser and goes through lessons 1 and 2 and the calibration.
 * Usage: npm run build && npm run test:e2e   (CHROME_PATH for another Chrome,
 * E2E_SHOTS=folder to save screenshots, E2E_DEV=1 to test against next dev)
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import puppeteer from "puppeteer-core";

const PORT = Number(process.env.E2E_PORT ?? 3117);
const URL_ = `http://localhost:${PORT}`;
const dir = mkdtempSync(path.join(tmpdir(), "smash-e2e-"));
const shots = process.env.E2E_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const dbPath = path.join(dir, "test.db");

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.env.E2E_DEV ? "dev" : "start", "-p", String(PORT)], { env: { ...process.env, SMASH_DB_PATH: dbPath }, stdio: ["ignore", "ignore", "inherit"] });

/** Runs in the page. Replaces the microphone with a virtual one that hears window.__pluck() and, after delaySec, the speakers. */
function fakeMic(delaySec) {
  const Native = window.AudioContext;
  const connect = AudioNode.prototype.connect;
  window.AudioContext = class extends Native {
    constructor(o) {
      super(o);
      window.__ctx = this;
      window.__air = this.createDelay(1);
      window.__air.delayTime.value = delaySec;
      window.__mic = this.createMediaStreamDestination();
      connect.call(window.__air, window.__mic);
    }
  };
  // Whatever goes to the speakers also reaches the microphone.
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to === this.context.destination) connect.call(this, window.__air);
    return connect.call(this, to, ...rest);
  };
  navigator.mediaDevices.getUserMedia = async () => window.__mic.stream;
  window.__pluck = (midi, { gain = 0.3, dur = 1, at } = {}) => {
    const ctx = window.__ctx, sr = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, Math.round(dur * sr), sr), out = buffer.getChannelData(0);
    const period = sr / (440 * 2 ** ((midi - 69) / 12)), n = Math.floor(period - 0.5), f = period - 0.5 - n;
    for (let i = 0; i < n; i++) out[i] = Math.random() * 2 - 1;
    for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) out[i] = (out[i] + out[i - 1]) / 2;
    const y = (i) => (i < 0 ? 0 : out[i]);
    for (let i = n; i < out.length; i++) { const d = i - n; out[i] = 0.997 * (((1 - f) * (y(d) + y(d - 1))) / 2 + (f * (y(d - 1) + y(d - 2))) / 2); }
    const fade = Math.round(0.015 * sr);
    for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    g.gain.value = gain; src.buffer = buffer;
    connect.call(src, g); connect.call(g, window.__air);
    src.start(at ?? 0);
  };
  // Notes the moment the highway appears, to play in time with it.
  new MutationObserver(() => {
    const c = document.querySelector('canvas[aria-label^="Autopista"]');
    if (c && window.__stage !== c) { window.__stage = c; window.__t0 = window.__ctx.currentTime; }
  }).observe(document, { childList: true, subtree: true });
}

const OPEN = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, message) => { if (!ok) throw new Error(message); console.log(`  ok  ${message}`); };

async function session(name, flow) {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", headless: true,
    args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"], defaultViewport: { width: 1440, height: 810 },
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setExtraHTTPHeaders({ "Accept-Language": "es" }); // the flows look for the Spanish text
  await page.evaluateOnNewDocument(fakeMic, 0.06);
  const t = {
    page,
    click: (text) => page.locator(`::-p-xpath(//*[self::button or self::a][contains(normalize-space(), "${text}")])`).setTimeout(8000).click(),
    see: (text) => page.waitForFunction((x) => document.body.innerText.toLowerCase().includes(x.toLowerCase()), { timeout: 15000 }, text),
    text: (id) => page.$eval(`[data-testid="${id}"]`, (e) => e.textContent),
    pluck: (midi, o) => page.evaluate((m, x) => window.__pluck(m, x), midi, o),
    goto: (p) => page.goto(URL_ + p, { waitUntil: "networkidle0" }),
    shot: (n) => shots && page.screenshot({ path: path.join(shots, `${n}.png`) }),
    result: async (timeout) => (await page.waitForSelector('[data-testid="result"]', { timeout })).evaluate((e) => ({ passed: e.dataset.passed === "true", text: e.innerText.replace(/\s+/g, " ") })),
    register: async (nickname) => {
      await t.goto("/");
      await page.waitForSelector("dialog[open]");
      await t.shot(`${name}-registro`);
      await page.type('[name="name"]', "Prueba");
      await page.type('[name="nickname"]', nickname);
      await page.$eval('[name="birthDate"]', (e) => { e.value = "1995-05-05"; });
      await t.click("Crear perfil");
      await page.waitForSelector("dialog", { hidden: true });
      check((await page.$eval(".badge", (e) => e.textContent)).includes(nickname), `${name}: active profile in the top bar`);
    },
  };
  try {
    await flow(t);
    check(errors.length === 0, `${name}: no console errors ${errors.join(" | ")}`);
  } catch (e) {
    await t.shot(`${name}-fallo`);
    console.error(`FALLO ${name}:`, e.message, errors);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

async function lesson1(t) {
  await t.register("LeccionUno");
  await t.shot("menu");
  await t.goto("/learning");
  check((await t.text("completion")) === "0 %", "classical guitar starts at 0 %");
  await t.shot("instrumentos");
  await t.click("Empezar");
  await t.see("Tu ruta");
  await t.shot("timeline");
  check((await t.page.$$('a[href^="/learning/guitarra-clasica/l"]')).length === 1, "only lesson 1 is accessible at the start");
  await t.goto("/learning/guitarra-clasica/l02/play");
  check(new URL(t.page.url()).pathname === "/learning/guitarra-clasica", "a locked lesson redirects to the course path");
  await t.goto("/learning/guitarra-clasica/l01");
  await t.shot("intro");
  await t.click("Siguiente");
  await t.click("Empezar");
  for (const box of await t.page.$$('input[type="checkbox"]')) await box.click();
  await t.click("Todo en su sitio");
  await t.result(5000);
  await t.click("Siguiente ejercicio");
  await t.click("Empezar");
  await t.page.waitForSelector('[data-testid="cents"]');
  await t.pluck(39.7, { dur: 1.2 });
  await sleep(1100);
  check((await t.text("progress")) === "0/6", "a string at -30 cents is not accepted as tuned");
  await t.shot("afinar");
  for (const s of [6, 5, 4, 3, 2, 1]) {
    await sleep(500);
    await t.pluck(OPEN[s], { dur: 2 });
    await t.page.waitForFunction((n) => document.querySelector('[data-testid="progress"]')?.textContent === `${n}/6`, { timeout: 6000 }, 7 - s);
  }
  check((await t.result(5000)).passed, "tuning exercise passed");
  await t.click("Siguiente ejercicio");
  await t.click("Empezar");
  for (let i = 0; i < 20; i++) {
    await t.page.waitForFunction((n) => document.querySelector('[data-testid="progress"]')?.textContent === `${n}/20` && document.querySelector('[data-testid="feedback"]').textContent.startsWith("¿"), { timeout: 6000 }, i);
    await sleep(i === 0 ? 400 : 60);
    const target = Number(await t.page.$eval('[data-testid="neck"]', (e) => e.dataset.target));
    if (i === 3) { await t.pluck(OPEN[target === 1 ? 2 : 1], { dur: 0.8 }); await sleep(350); await t.shot("reconocer"); } // one deliberate mistake
    else await t.pluck(OPEN[target], { dur: 0.8 });
  }
  const r = await t.result(6000);
  check(r.passed && r.text.includes("95 %"), `19 of 20 strings: ${r.text.slice(0, 60)}`);
  await t.see("Lección completada");
  await t.shot("resultado");
  await t.click("Volver a la ruta");
  await t.page.waitForFunction(() => document.querySelectorAll('a[href^="/learning/guitarra-clasica/l"]').length === 2);
  check(true, "lesson 2 is unlocked");
  await t.click("Instrumentos");
  await t.page.waitForFunction(() => document.querySelector('[data-testid="completion"]')?.textContent === "10 %", { timeout: 8000 });
  check(true, "the course reaches 10 % with one lesson of ten");
  await t.shot("instrumentos-10");
}

/** Marks lesson 1 as passed for a new profile. */
async function skipLesson1(t, nickname) {
  await t.register(nickname);
  const db = new Database(dbPath);
  const { id } = db.prepare("select id from users where nickname = ?").get(nickname);
  for (const e of ["afinar", "reconocer"]) db.prepare("insert into exercise_progress values (?,?,?,1,1,1,0)").run(id, "l01", e);
  db.close();
}

async function lesson2(t) {
  await skipLesson1(t, "LeccionDos");
  await t.goto("/settings");
  await t.click("Calibrar");
  await sleep(4000);
  await t.shot("settings");
  await t.see("Calibrado:");
  const ms = Number((await t.page.evaluate(() => document.body.innerText)).match(/Calibrado: (\d+) ms/)[1]);
  check(ms >= 45 && ms <= 95, `calibration with 60 ms simulated: measures ${ms} ms`);
  await t.goto("/settings");
  await t.see(`Ajuste manual: ${ms} ms`);
  check(true, "calibration is kept");

  await t.goto("/learning/guitarra-clasica/l02/play");
  await t.click("Empezar");
  await t.page.waitForSelector("canvas");
  await sleep(5000);
  check((await t.text("progress")) === "0/16", "in wait mode the highway stops");
  await t.pluck(OPEN[3], { dur: 0.5 });
  await t.see("toca la 1.ª");
  await t.shot("espera");
  await t.pluck(OPEN[1], { dur: 0.8 });
  await t.page.waitForFunction(() => document.querySelector('[data-testid="progress"]').textContent === "1/16", { timeout: 4000 });
  check(true, "advances with the right note after a mistake");
  await t.click("Pausa");
  await t.see("En pausa");
  await t.click("Continuar");
  await t.page.waitForFunction(() => !document.querySelector('[data-testid="feedback"]').textContent.includes("pausa"));
  check(true, "pauses and resumes");
}

async function tempo(t) {
  await skipLesson1(t, "Pulso");
  await t.goto("/learning/guitarra-clasica/l02/play");
  await t.click("Mantén el pulso");
  await t.click("Empezar");
  await t.page.waitForFunction(() => window.__t0 !== undefined);
  await t.page.evaluate(() => {
    for (let i = 0; i < 32; i++) window.__pluck(Math.floor(i / 4) % 2 ? 59 : 64, { at: window.__t0 + 0.2 + 4 + i + (Math.random() - 0.5) * 0.04, dur: 1.02, gain: 0.26 + Math.random() * 0.08 });
  });
  await sleep(9300);
  await t.shot("tempo");
  const r = await t.result(45000);
  check(r.passed, `32 notas a tempo: ${r.text.slice(0, 120)}`);
}

async function pages(t) {
  await t.register("Paginas");
  for (const [from, to] of [["/learning", "/"], ["/practice", "/"], ["/tools", "/"], ["/settings", "/"], ["/tools/tuner", "/tools"], ["/learning/guitarra-clasica", "/learning"], ["/learning/guitarra-clasica/l01", "/learning/guitarra-clasica"]]) {
    await t.goto(from);
    await t.page.click("main .back");
    await t.page.waitForFunction((p) => location.pathname === p, { timeout: 8000 }, to);
  }
  check(true, "every screen has a way back to its parent");
  await t.goto("/practice");
  check((await t.page.$$("tbody tr")).length === 10, "10 songs in the library");
  await t.shot("practice");
  await t.page.type("main input", "musica");
  await t.see("1 de 10 canciones");
  check(true, "filters by title ignoring accents");
  await t.click("Quitar filtros");
  await t.page.select("main label:nth-of-type(5) select", "piano");
  await t.see("3 de 10 canciones");
  check(true, "filters by instrument");
  await t.goto("/tools");
  await t.shot("tools");
  await t.click("Abrir afinador");
  await t.page.waitForFunction(() => location.pathname === "/tools/tuner" && !document.body.innerText.includes("Conectando")); // the microphone starts by itself
  await t.pluck(45.12, { dur: 2 });
  await sleep(900);
  check(/\+1[0-4] cents/.test(await t.text("cents")), `tuner: A at +12 cents, reads ${await t.text("cents")}`);
  await t.shot("afinador");
  await t.click("Paginas");
  await t.see("¿Quién toca hoy?");
  await t.shot("perfiles");
  await t.click("Nuevo perfil");
  await t.page.type('[name="name"]', "Otra");
  await t.page.type('[name="nickname"]', "PAGINAS");
  await t.page.$eval('[name="birthDate"]', (e) => { e.value = "1990-01-01"; });
  await t.click("Crear perfil");
  await t.see("ya está cogido");
  check(true, "duplicate nickname rejected");
}

try {
  for (let i = 0; ; i++) {
    if (await fetch(URL_).then((r) => r.ok, () => false)) break;
    if (server.exitCode !== null || i > 60) throw new Error("The server does not start");
    await sleep(250);
  }

  const only = process.argv[2];
  const flows = { l1: ["lesson 1", lesson1], l2: ["lesson 2", lesson2], pulso: ["pulse", tempo], paginas: ["pages", pages] };
  await Promise.all(Object.entries(flows).filter(([k]) => !only || k === only).map(([, [name, flow]]) => session(name, flow)));
} finally {
  server.kill();
  rmSync(dir, { recursive: true, force: true });
}
