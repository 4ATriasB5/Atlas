// RECOLECTOR DE GRÁFICOS. Se ejecuta con:  npm run graficos
//
//   historicos/XXX.json -> precios de una empresa o de un ETF de país, para su gráfico:
//       puntos:  cierre semanal desde 2016 y, el último año, cierre diario
//       intradia: precio cada 5 minutos de las últimas 5 sesiones (horario normal de Nueva York), para 1D y 5D
//
// Fuente: Alpaca (cuenta gratuita; claves ALPACA_KEY_ID y ALPACA_SECRET), precios oficiales de la bolsa
// estadounidense (feed «sip»), ajustados por desdoblamientos. El plan gratuito no deja pedir los últimos
// 15 minutos, así que todo termina 16 minutos antes de ahora.
//
// Estos archivos NO se guardan en el proyecto (están en .gitignore): se vuelven a descargar enteros en
// cada publicación, en uno o dos minutos. Así el proyecto no crece cada día.

import { writeFile, readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATOS = path.join(RAIZ, 'public', 'datos');
const HISTORICOS = path.join(DATOS, 'historicos');

try {
  process.loadEnvFile(path.join(RAIZ, '.env'));
} catch {
  /* sin archivo .env: no pasa nada */
}
const ID = process.env.ALPACA_KEY_ID?.trim();
const SECRETO = process.env.ALPACA_SECRET?.trim();
const DIA = 86_400_000;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
/** Deja en la web cómo fue la última descarga (sin claves), para poder ver los fallos desde fuera. */
async function estado(datos) {
  try {
    await mkdir(DATOS, { recursive: true });
    await writeFile(path.join(DATOS, 'graficos-estado.json'), JSON.stringify({ fecha: new Date().toISOString(), ...datos }), 'utf8');
  } catch {
    /* no importa */
  }
}
const redondo = (v) => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(v >= 1000 ? 2 : 4)) : null);

/** Descarga barras de muchos símbolos a la vez, página a página. Devuelve { SIMBOLO: [barras] }. */
async function barras(simbolos, marco, inicio, fin) {
  const todas = {};
  let pagina = null;
  for (let intento = 0; ; ) {
    const url = new URL('https://data.alpaca.markets/v2/stocks/bars');
    url.search = new URLSearchParams({
      symbols: simbolos.join(','),
      timeframe: marco,
      start: inicio,
      end: fin,
      limit: '10000',
      adjustment: 'split',
      feed: 'sip',
      ...(pagina ? { page_token: pagina } : {}),
    });
    const r = await fetch(url, {
      headers: { 'APCA-API-KEY-ID': ID, 'APCA-API-SECRET-KEY': SECRETO },
      signal: AbortSignal.timeout(60_000),
    });
    if (r.status === 429 && intento++ < 5) {
      await esperar(20_000); // límite por minuto: se espera y se repite
      continue;
    }
    if (!r.ok) throw new Error(`Alpaca respondió ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const j = await r.json();
    for (const [s, lista] of Object.entries(j.bars ?? {})) (todas[s] ??= []).push(...lista);
    pagina = j.next_page_token;
    if (!pagina) return todas;
    await esperar(350); // de sobra por debajo de 200 consultas por minuto
  }
}

/** Hora de Nueva York de una barra, en minutos desde medianoche, y su fecha. */
const enNY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function horaNY(iso) {
  const p = Object.fromEntries(enNY.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, minutos: Number(p.hour) * 60 + Number(p.minute) };
}

async function leerJson(ruta) {
  try {
    return JSON.parse(await readFile(ruta, 'utf8'));
  } catch {
    return null;
  }
}

async function principal() {
  console.log('▸ Gráficos (Alpaca)');
  if (!ID || !SECRETO) {
    console.error('   Faltan las claves ALPACA_KEY_ID y ALPACA_SECRET: los gráficos quedan sin datos (ver LEEME.md).');
    await estado({ ok: false, error: `faltan claves: id ${ID ? 'sí' : 'no'}, secreto ${SECRETO ? 'sí' : 'no'}` });
    process.exit(1);
  }
  const empresas = (await leerJson(path.join(DATOS, 'empresas.json')))?.empresas ?? [];
  const bolsas = await leerJson(path.join(DATOS, 'bolsas.json'));
  const simbolos = [
    ...new Set([
      ...empresas.map((e) => e.t),
      ...Object.values(bolsas?.paises ?? {}).map((b) => b.simbolo),
      ...Object.values(bolsas?.extra ?? {}).map((b) => b.simbolo),
    ]),
  ].filter(Boolean);
  console.log(`   ${simbolos.length} símbolos`);

  const ahora = Date.now();
  const fin = new Date(ahora - 16 * 60_000).toISOString();
  const haceUnAño = new Date(ahora - 380 * DIA).toISOString().slice(0, 10);
  const semanal = {};
  const diario = {};
  const intradia = {};
  const GRUPO = 100; // símbolos por consulta
  for (let i = 0; i < simbolos.length; i += GRUPO) {
    const grupo = simbolos.slice(i, i + GRUPO);
    Object.assign(semanal, await barras(grupo, '1Week', '2016-01-01', fin));
    Object.assign(diario, await barras(grupo, '1Day', haceUnAño, fin));
    Object.assign(intradia, await barras(grupo, '5Min', new Date(ahora - 10 * DIA).toISOString(), fin));
    console.log(`   ${Math.min(i + GRUPO, simbolos.length)} de ${simbolos.length}`);
  }

  await mkdir(HISTORICOS, { recursive: true });
  const actualizado = new Date().toISOString();
  let n = 0;
  for (const s of simbolos) {
    const dias = (diario[s] ?? []).map((b) => [b.t.slice(0, 10), redondo(b.c)]);
    // una semana entra solo si acabó antes del primer día con precio diario
    const corte = dias.length ? new Date(new Date(dias[0][0]).getTime() - 6 * DIA).toISOString().slice(0, 10) : '9999';
    // semanal hasta donde empieza el diario (la barra semanal de Alpaca lleva la fecha del lunes)
    const semanas = (semanal[s] ?? []).map((b) => [b.t.slice(0, 10), redondo(b.c)]).filter(([f]) => f < corte);
    const puntos = [...semanas, ...dias].filter(([, c]) => c !== null);
    // 5 minutos: solo el horario normal (9:30 a 16:00 de Nueva York) y solo las 5 últimas sesiones
    const sesiones = new Map();
    for (const b of intradia[s] ?? []) {
      const { fecha, minutos } = horaNY(b.t);
      if (minutos < 570 || minutos >= 960) continue;
      if (!sesiones.has(fecha)) sesiones.set(fecha, []);
      sesiones.get(fecha).push([b.t.slice(0, 16) + 'Z', redondo(b.c)]);
    }
    const ultimas = [...sesiones.keys()].sort().slice(-5);
    const linea = ultimas.flatMap((f) => sesiones.get(f));
    if (puntos.length < 2 && linea.length < 2) continue;
    await writeFile(path.join(HISTORICOS, `${s}.json`), JSON.stringify({ t: s, actualizado, puntos, intradia: linea }), 'utf8');
    n++;
  }
  console.log(`   ${n} gráficos guardados`);
  await estado({ ok: true, graficos: n });
}

principal().catch(async (e) => {
  console.error(`   ERROR en gráficos: ${e.message}`);
  await estado({ ok: false, error: String(e.message).slice(0, 300) });
  process.exit(1);
});
