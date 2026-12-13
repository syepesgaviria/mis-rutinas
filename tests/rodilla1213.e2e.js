/* Recorrido del ajuste único de la rodilla (pedido la noche del 12 dic 2026, hora de Colombia) a tamaño iPhone, con un respaldo mínimo armado aquí (no usa
   datos personales). Tendinitis rotuliana con abductores y aductores débiles: Pierna A y Pierna B quedan en pausa hasta
   la semana del 11 ene 2027 y empiezan con una superserie de cadera para cuando vuelvan. Los días de pierna sin hacer de
   esta semana y la siguiente quedan en pausa; los hechos, los pasados y los de torso no se tocan. La semana nueva se
   arma con la pausa, el cardio aparte no toma los días en pausa y, terminada la pausa, la pierna vuelve sola.
   node tests/rodilla1213.e2e.js   (requiere el servidor: node tools/servir.js 8765 /mis-rutinas) */
'use strict';
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');
const BASE = 'http://localhost:8765/mis-rutinas/';
const SALIDA = path.join(__dirname, 'salida');
let fallos = 0;
function ok(c, m){ console.log((c ? 'OK   ' : 'FALLO') + ' ' + m); if (!c) fallos++; }
const quieto = p => p.waitForFunction(() => !document.querySelector('.card.loading'));

const it = (k, ex, g, log) => ({ k: k, ex: ex, sets: '3', reps: '8-12', kg: '40', rest: '1:30', g: g || '', hr: log ? '10,10,9' : '' });
const piernaA = (k, log) => [it(k + '1', 'sentadilla', '', log), it(k + '2', 'pmrmanc', 'A', log), it(k + '3', 'elevcolgado', 'A', log)];
const piernaB = k => [it(k + '1', 'hipthrust'), it(k + '2', 'pared', 'C'), it(k + '3', 'curldeslizante', 'C')];
const dia = (fecha, nombre, tipo, items) => ({ esquema: 1, fecha: fecha, name: nombre, rest: false, tipo: tipo, items: items });
const cardio = fecha => dia(fecha, 'Cardio', 'cd', [{ k: 'c' + fecha, ex: 'correr', min: '30', zona: 'Zona 2' }]);
const T = '2026-11-10T12:00:00.000Z';
const respaldo = {
  formato: 'mis-rutinas-respaldo-1', exportado: '2026-12-13T12:00:00.000Z', app: 'prueba', fotos: {},
  colecciones: {
    migracion: { 'dias-1': { esquema: 1, id: 'dias-1', estado: 'completa', inicio: '2026-11-05T12:00:00.000Z', fin: '2026-11-05T12:01:00.000Z' } },
    diasTipo: {
      pa: { name: 'Pierna A', items: piernaA('pa', false), ejemplo: false, updatedAt: T },
      tb: { name: 'Torso B', items: [it('tb1', 'inclinado')], ejemplo: false, updatedAt: T },
      pb: { name: 'Pierna B', items: piernaB('pb'), ejemplo: false, updatedAt: T },
      ta: { name: 'Torso A', items: [it('ta1', 'banca')], ejemplo: false, updatedAt: T },
      cd: { name: 'Cardio', items: [{ k: 'cd1', ex: 'correr', min: '30', zona: 'Zona 2' }], ejemplo: false, updatedAt: T }
    },
    ciclo: { principal: { orden: ['pa', 'tb', 'pb', 'ta'], ajustes: ['plan-2026-11-10', 'torsob-2026-11-15', 'proyeccion-2026-11-21'], cardio: { tipo: 'cd', dias: [2, 5] }, updatedAt: T } },
    dias: {
      '2026-12-07': dia('2026-12-07', 'Pierna A', 'pa', piernaA('h', true)),   /* lunes, hecho: no se toca */
      '2026-12-10': dia('2026-12-10', 'Torso B', 'tb', [it('x', 'inclinado', '', true)]),
      '2026-12-11': dia('2026-12-11', 'Pierna B', 'pb', piernaB('v')),         /* viernes pasado sin hacer: no se toca */
      '2026-12-13': dia('2026-12-13', 'Pierna B', 'pb', piernaB('d')),         /* hoy, sin hacer: queda en pausa */
      '2026-12-14': dia('2026-12-14', 'Torso A', 'ta', [it('y', 'banca')]),
      '2026-12-16': cardio('2026-12-16'),
      '2026-12-17': dia('2026-12-17', 'Pierna A', 'pa', piernaA('j', false)),  /* jueves siguiente: queda en pausa */
      '2026-12-18': dia('2026-12-18', 'Torso B', 'tb', [it('z', 'inclinado')]),
      '2026-12-19': cardio('2026-12-19'),
      '2026-12-20': dia('2026-12-20', 'Pierna B', 'pb', piernaB('s'))          /* domingo siguiente: queda en pausa */
    }
  }
};
const forma = items => items.map(i => i.ex + ':' + (i.g || '')).join(',');
const ENPAUSA = d => !!d && d.rest === true && d.pausa === true && (d.items || []).length === 0 && !d.tipo;

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const archivo = path.join(SALIDA, 'rodilla-respaldo.json');
  fs.writeFileSync(archivo, JSON.stringify(respaldo));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'es-CO', timezoneId: 'America/Bogota' });
  const page = await ctx.newPage();
  await page.clock.setSystemTime(new Date('2026-12-12T21:40:00-05:00'));
  const errores = []; page.on('pageerror', e => errores.push(e.message)); page.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
  await page.goto(BASE, { waitUntil: 'load' }); await quieto(page);
  await page.click('.bottomnav [data-t="progreso"]'); await page.click('[data-a="open-datos"]');
  await page.setInputFiles('[data-f="resp-file"]', archivo); await page.waitForSelector('[data-a="resp-restaurar-ok"]');
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('[data-a="resp-restaurar-ok"]')]);
  await quieto(page);
  const estado = () => page.evaluate(() => JSON.parse(JSON.stringify(window.RutinasRuntime._pruebas.estado.cols)));
  const aplicado = await page.waitForFunction(() => { const e = window.RutinasRuntime._pruebas.estado.cols; return !!(e.ciclo.principal && (e.ciclo.principal.ajustes || []).indexOf('rodilla-2026-12-13') >= 0); }, null, { timeout: 8000 }).then(() => true, () => false);

  // 1. al abrir, el ajuste se aplica una vez y avisa
  ok(aplicado, 'el ajuste de la rodilla queda registrado en el ciclo');
  const aviso = await page.locator('.toast').innerText().catch(() => '');
  ok(/Pierna A, Pierna B y Cardio en pausa por la terapia de rodilla/.test(aviso) && /11 ene 2027/.test(aviso) && /3 días de pierna y 2 de cardio/.test(aviso) && /superserie de cadera/.test(aviso), 'el aviso dice qué cambió: ' + aviso);
  await page.screenshot({ path: path.join(SALIDA, 'rod1-aviso.png') });
  await page.waitForTimeout(800);
  let e = await estado();
  ok(JSON.stringify(e.ciclo.principal.pausa) === JSON.stringify({ tipos: ['pa', 'pb', 'cd'], hasta: '2027-01-11', motivo: 'la terapia de rodilla' }), 'la pausa queda guardada en el ciclo: ' + JSON.stringify(e.ciclo.principal.pausa));

  // 2. días tipo: bloque de cadera como superserie A y las letras de antes corridas
  ok(forma(e.diasTipo.pa.items) === 'almeja:A,aducpelota:A,sentadilla:,pmrmanc:B,elevcolgado:B', 'Pierna A empieza con almeja y pelota: ' + forma(e.diasTipo.pa.items));
  ok(forma(e.diasTipo.pb.items) === 'abdlateral:A,copenhague:A,hipthrust:,pared:D,curldeslizante:D', 'Pierna B empieza con abducción de lado y Copenhague: ' + forma(e.diasTipo.pb.items));
  const pel = e.diasTipo.pa.items[1], cop = e.diasTipo.pb.items[1];
  ok(pel.reps === '20-30s' && pel.rest === '0:45' && !e.diasTipo.pa.items[0].rest && cop.reps === '6-10' && !pel.kg, 'series, tiempos y descanso del bloque: pelota ' + pel.reps + ' y ' + pel.rest);
  ok(e.diasTipo.tb.items.length === 1 && e.diasTipo.ta.items.length === 1, 'Torso A y Torso B no se tocan');

  // 3. días: los de pierna pendientes quedan en pausa; lo hecho, lo pasado y el torso no
  ok(ENPAUSA(e.dias['2026-12-13']) && ENPAUSA(e.dias['2026-12-17']) && ENPAUSA(e.dias['2026-12-20']), 'hoy y los días de pierna de la semana siguiente quedan en pausa');
  ok(e.dias['2026-12-07'].tipo === 'pa' && e.dias['2026-12-07'].items[0].hr === '10,10,9', 'el lunes hecho queda como se hizo');
  ok(e.dias['2026-12-11'].tipo === 'pb' && e.dias['2026-12-11'].items.length === 3, 'el viernes pasado sin hacer no se toca');
  ok(e.dias['2026-12-14'].tipo === 'ta' && e.dias['2026-12-18'].tipo === 'tb', 'el torso de la semana siguiente sigue igual');
  const sinCardio = d => !!d && d.rest === true && !d.pausa && !d.tipo && (d.items || []).length === 0;
  ok(sinCardio(e.dias['2026-12-16']) && sinCardio(e.dias['2026-12-19']), 'cero cardio: miércoles y sábado quedan en descanso, sin marca de pausa');

  // 4. en pantalla: la semana siguiente muestra los días en pausa
  await page.click('.bottomnav [data-t="semana"]'); await page.click('[data-a="wk-next"]'); await page.waitForTimeout(600);
  const tarjetas = await page.locator('.daycard').allInnerTexts();
  ok(tarjetas.filter(t => /En pausa/.test(t)).length === 2 && tarjetas.some(t => /Torso A/.test(t)) && tarjetas.some(t => /Torso B/.test(t)), 'la semana siguiente: dos días en pausa, Torso A y Torso B');
  const banner = await page.locator('.banner.pend').first().innerText().catch(() => '');
  ok(/en pausa por la terapia de rodilla/.test(banner) && /11 ene 2027/.test(banner), 'la semana muestra un aviso fijo de la pausa: ' + banner);
  await page.screenshot({ path: path.join(SALIDA, 'rod2-semana-siguiente.png'), fullPage: true });

  // 5. el ciclo muestra la pausa y su fecha de regreso
  await page.click('.bottomnav [data-t="tipos"]'); await page.click('[data-a="open-ciclocfg"]'); await page.waitForSelector('#pausa-hasta');
  const cfg = await page.locator('.vbody').innerText();
  ok(/pausa/i.test(cfg) && /activa/i.test(cfg) && /vuelven la semana del 11 ene 2027/.test(cfg) && await page.inputValue('#pausa-hasta') === '2027-01-11', 'Ciclo muestra la pausa activa y la fecha de regreso');
  await page.locator('.sechead:has-text("Pausa")').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(SALIDA, 'rod3-ciclo.png') });
  await page.click('[data-a="back"]');

  // 6. el día tipo Pierna A muestra la superserie de cadera
  await page.locator('[data-a="open-tipo"]:has-text("Pierna A"), .tipocard:has-text("Pierna A")').first().click(); await page.waitForSelector('.excard');
  const tipoTxt = await page.locator('.vbody').innerText();
  ok(/Superserie A/.test(tipoTxt) && /Almeja con banda/.test(tipoTxt) && /Aducción con pelota/.test(tipoTxt) && /Superserie B/.test(tipoTxt), 'Pierna A muestra la superserie A de cadera y la B de antes');
  await page.screenshot({ path: path.join(SALIDA, 'rod4-pierna-a.png'), fullPage: true });
  await page.click('[data-a="back"]');

  // 7. recargar no lo aplica dos veces
  await page.reload({ waitUntil: 'load' }); await quieto(page); await page.waitForTimeout(1200);
  e = await estado();
  ok(forma(e.diasTipo.pa.items).split('almeja').length === 2 && e.ciclo.principal.ajustes.filter(a => a === 'rodilla-2026-12-13').length === 1, 'tras recargar nada se repite');

  // 8. la semana del 21 dic se arma sola con la pausa: mismos cuatro días, dos de torso y dos en pausa; cardio en sus días
  await page.clock.setSystemTime(new Date('2026-12-21T09:00:00-05:00'));
  await page.reload({ waitUntil: 'load' }); await quieto(page);
  await page.click('.bottomnav [data-t="semana"]');
  await page.waitForFunction(() => !!window.RutinasRuntime._pruebas.estado.cols.dias['2026-12-21'], null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(800);
  e = await estado();
  const sem = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'].map(f => e.dias[f]);
  const res = sem.map(d => !d ? '-' : d.pausa ? 'P' : d.rest ? 'D' : d.tipo);
  ok(res.filter(x => x === 'P').length === 2 && res.filter(x => x === 'ta' || x === 'tb').length === 2 && !res.some(x => x === 'pa' || x === 'pb'), 'semana del 21 dic: dos de torso y dos en pausa, sin pierna: ' + res.join(' '));
  ok(!res.includes('cd'), 'cero cardio también en la semana nueva: ' + res.join(' '));

  // 9. terminada la pausa, la pierna vuelve sola y con el bloque de cadera
  await page.clock.setSystemTime(new Date('2027-01-11T09:00:00-05:00'));
  await page.reload({ waitUntil: 'load' }); await quieto(page);
  await page.click('.bottomnav [data-t="semana"]');
  await page.waitForFunction(() => !!window.RutinasRuntime._pruebas.estado.cols.dias['2027-01-11'], null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(800);
  e = await estado();
  const ene = ['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16', '2027-01-17'].map(f => e.dias[f]);
  const tiposEne = ene.map(d => !d ? '-' : d.pausa ? 'P' : d.rest ? 'D' : d.tipo);
  ok(!tiposEne.includes('P') && tiposEne.filter(x => x === 'pa' || x === 'pb').length === 2 && tiposEne.filter(x => x === 'ta' || x === 'tb').length === 2, 'semana del 11 ene: vuelve la pierna, sin pausa: ' + tiposEne.join(' '));
  ok(tiposEne[2] === 'cd' && tiposEne[5] === 'cd', 'y vuelve el cardio en miércoles y sábado: ' + tiposEne.join(' '));
  const pierna = ene.find(d => d && (d.tipo === 'pa' || d.tipo === 'pb'));
  ok(pierna && pierna.items[0].g === 'A' && ['almeja', 'abdlateral'].includes(pierna.items[0].ex), 'y el día de pierna empieza con el bloque de cadera');
  await page.screenshot({ path: path.join(SALIDA, 'rod5-vuelve.png'), fullPage: true });

  ok(errores.length === 0, 'sin errores de consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
  await browser.close();
  console.log(fallos ? fallos + ' fallos' : 'Todo bien');
  process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
