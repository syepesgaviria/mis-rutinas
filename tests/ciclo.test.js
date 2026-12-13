/* Pruebas de la lógica del ciclo (ciclo.js). node tests/ciclo.test.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
global.window = global;
new Function(fs.readFileSync(path.join(__dirname, '..', 'ciclo.js'), 'utf8'))();
const C = window.Ciclo;
const ORDEN = ['pa', 'tb', 'pb', 'ta'];
let n = 0;
function prueba(nombre, fn){ try { fn(); n++; console.log('OK    ' + nombre); } catch (e) { console.log('FALLO ' + nombre + ': ' + e.message); process.exitCode = 1; } }

prueba('normalizar completa lo que falta y descarta basura', () => {
  const c = C.normalizar({ orden: ['pa', 'pa', 3, 'tb'], dias: { 3: [4, 2, 0, 9], 4: [1, 1] } });
  assert.deepStrictEqual(c.orden, ['pa', 'tb']);
  assert.deepStrictEqual(c.dias[3], [0, 2, 4]);
  assert.deepStrictEqual(c.dias[4], [0, 3, 4, 6], 'un listado con menos días de los que dice cae al valor por defecto');
  assert.deepStrictEqual(C.normalizar(null).orden, []);
  assert.deepStrictEqual(C.diasPara(c, 2), [0, 3]);
});

prueba('la partida es el siguiente al último día hecho del ciclo, aunque no sea el más reciente', () => {
  const h = [
    { fecha: '2026-10-26', tipo: 'pa', hecho: true },
    { fecha: '2026-10-29', tipo: 'tb', hecho: true },
    { fecha: '2026-10-30', tipo: 'pb', hecho: false },
    { fecha: '2026-11-01', tipo: 'ta', hecho: false },
    { fecha: '2026-11-02', tipo: 'cardio_solo', hecho: true }
  ];
  const p = C.partida(ORDEN, h);
  assert.strictEqual(p.idx, 2, 'después de Torso B viene Pierna B');
  assert.deepStrictEqual(p.desde, { fecha: '2026-10-29', tipo: 'tb' });
  assert.deepStrictEqual(C.partida(ORDEN, []), { idx: 0, desde: null });
  assert.strictEqual(C.partida(ORDEN, [{ fecha: '2026-11-01', tipo: 'ta', hecho: true }]).idx, 0, 'tras el último del ciclo vuelve al primero');
});

prueba('la partida cuenta lo planeado pendiente de la semana en curso y lo suelta si pasa sin hacerse', () => {
  /* sábado 21 nov: lunes a viernes hechos, domingo 22 Pierna A planeada */
  const h = [
    { fecha: '2026-11-16', tipo: 'tb', hecho: true },
    { fecha: '2026-11-18', tipo: 'pb', hecho: true },
    { fecha: '2026-11-20', tipo: 'ta', hecho: true },
    { fecha: '2026-11-22', tipo: 'pa', hecho: false, planeado: true }
  ];
  const p = C.partida(ORDEN, h);
  assert.strictEqual(p.idx, 1, 'tras la Pierna A planeada sigue Torso B');
  assert.deepStrictEqual(p.desde, { fecha: '2026-11-22', tipo: 'pa', planeado: true });
  /* lunes 23: el domingo pasó sin hacerse, ya no es planeado */
  const saltado = h.map(x => x.fecha === '2026-11-22' ? { fecha: x.fecha, tipo: 'pa', hecho: false, planeado: false } : x);
  assert.strictEqual(C.partida(ORDEN, saltado).idx, 0, 'sin la Pierna A del domingo vuelve a Pierna A');
  assert.strictEqual(C.partida(ORDEN, saltado).desde.planeado, undefined);
  const hecho = h.map(x => x.fecha === '2026-11-22' ? { fecha: x.fecha, tipo: 'pa', hecho: true } : x);
  assert.deepStrictEqual(C.partida(ORDEN, hecho).desde, { fecha: '2026-11-22', tipo: 'pa' }, 'hecho no lleva la marca de planeado');
});

prueba('proyeccionEstado: igual, recalcular o soltar si la semana se cambió a mano', () => {
  const rec = { idx: 1, tipos: { 0: 'tb', 3: 'pb', 4: 'ta', 6: 'pa' } };
  const semana = (cambios) => [0, 1, 2, 3, 4, 5, 6].map(i => Object.assign({ i, tipo: rec.tipos[i] || (i === 2 ? 'cardio' : null), hecho: false, pasado: false }, (cambios || {})[i]));
  assert.strictEqual(C.proyeccionEstado(rec, 1, ORDEN, semana()), 'igual');
  assert.strictEqual(C.proyeccionEstado(rec, 0, ORDEN, semana()), 'recalcular', 'la partida cambió: se recalcula');
  assert.strictEqual(C.proyeccionEstado(rec, 0, ORDEN, semana({ 3: { tipo: 'ta' } })), 'soltar', 'un día del ciclo cambiado a mano: no se toca');
  assert.strictEqual(C.proyeccionEstado(rec, 0, ORDEN, semana({ 1: { tipo: 'pa' } })), 'soltar', 'un día del ciclo agregado a mano: no se toca');
  assert.strictEqual(C.proyeccionEstado(rec, 0, ORDEN, semana({ 0: { tipo: 'ta', hecho: true } })), 'recalcular', 'lo hecho no cuenta como cambio a mano');
  assert.strictEqual(C.proyeccionEstado(null, 0, ORDEN, semana()), 'soltar');
  assert.deepStrictEqual(C.normalizar({ proyeccion: { '2026-11-23': rec } }).proyeccion, { '2026-11-23': rec }, 'normalizar conserva la proyección');
});

prueba('armar reparte N pasos en los días elegidos y deja el resto en descanso', () => {
  const a = C.armar(ORDEN, 2, [0, 3, 4, 6]);
  assert.deepStrictEqual(a.dias.map(d => d.accion === 'tipo' ? d.tipo : '-'), ['pb', '-', '-', 'ta', 'pa', '-', 'tb']);
  assert.strictEqual(a.siguiente, 2);
  const b = C.armar(ORDEN, 0, [3, 0]);
  assert.deepStrictEqual(b.dias.filter(d => d.accion === 'tipo').map(d => d.i + ':' + d.tipo), ['0:pa', '3:tb'], 'los días se ordenan antes de asignar');
  const c5 = C.armar(ORDEN, 0, [0, 1, 3, 4, 6]);
  assert.deepStrictEqual(c5.dias.filter(d => d.accion === 'tipo').map(d => d.tipo), ['pa', 'tb', 'pb', 'ta', 'pa'], 'con 5 sesiones el ciclo da la vuelta');
  assert.strictEqual(c5.siguiente, 1);
});

prueba('reorganizar conserva lo hecho, descansa lo pasado y sigue el ciclo en lo elegido', () => {
  /* miércoles: lunes Pierna A hecha, martes Torso B planeado y no hecho (pasado), resto planeado */
  const dias = [
    { i: 0, tipo: 'pa', hecho: true, pasado: true, contenido: true },
    { i: 1, tipo: 'tb', hecho: false, pasado: true, contenido: true },
    { i: 2, tipo: null, hecho: false, pasado: false, contenido: false },
    { i: 3, tipo: 'pb', hecho: false, pasado: false, contenido: true },
    { i: 4, tipo: 'ta', hecho: false, pasado: false, contenido: true },
    { i: 5, tipo: null, hecho: false, pasado: false, contenido: false },
    { i: 6, tipo: null, hecho: false, pasado: false, contenido: false }
  ];
  const r = C.reorganizar(ORDEN, 3, dias, [3, 5]);
  assert.deepStrictEqual(r.dias.map(d => d.accion + (d.tipo ? ':' + d.tipo : '')), ['mantener:pa', 'descanso', 'descanso', 'tipo:tb', 'descanso', 'tipo:pb', 'descanso']);
  assert.deepStrictEqual(r.reemplazados, [1, 3, 4], 'avisa de los días con plan que cambian o se quitan');
  assert.strictEqual(r.siguiente, 3);
});

prueba('reorganizar no marca como reemplazado un día que recibe el mismo tipo que ya tenía', () => {
  const dias = [
    { i: 0, tipo: 'pa', hecho: true, pasado: true, contenido: true },
    { i: 3, tipo: 'tb', hecho: false, pasado: false, contenido: true },
    { i: 4, tipo: 'pb', hecho: false, pasado: false, contenido: true }
  ];
  const r = C.reorganizar(ORDEN, 0, dias, [3, 4]);
  assert.deepStrictEqual(r.dias.filter(d => d.i === 3 || d.i === 4).map(d => d.accion), ['mantener', 'mantener']);
  assert.deepStrictEqual(r.reemplazados, []);
});

prueba('reorganizar con un día hecho a mitad de semana continúa desde ese día', () => {
  const dias = [
    { i: 0, tipo: 'pa', hecho: true, pasado: true, contenido: true },
    { i: 2, tipo: 'ta', hecho: true, pasado: true, contenido: true }
  ];
  const r = C.reorganizar(ORDEN, 1, dias, [4, 6]);
  assert.deepStrictEqual(r.dias.filter(d => d.accion === 'tipo').map(d => d.i + ':' + d.tipo), ['4:pa', '6:tb'], 'tras Torso A hecha el miércoles sigue Pierna A');
});

prueba('mover sube y baja dentro del orden sin salirse', () => {
  assert.deepStrictEqual(C.mover(ORDEN, 1, -1), ['tb', 'pa', 'pb', 'ta']);
  assert.deepStrictEqual(C.mover(ORDEN, 3, 1), ORDEN);
  assert.deepStrictEqual(C.mover(ORDEN, 0, -1), ORDEN);
});

prueba('la racha de descarga cuenta semanas seguidas con 3 o más sesiones y la corta una descarga o una semana floja', () => {
  const s = (ws, sesiones, descarga) => ({ ws, sesiones, descarga: !!descarga });
  assert.strictEqual(C.rachaDescarga([s('2026-09-28', 4), s('2026-10-05', 3), s('2026-10-12', 4)]), 3);
  assert.strictEqual(C.rachaDescarga([s('2026-09-28', 4), s('2026-10-05', 2), s('2026-10-12', 4)]), 1, 'la semana de 2 sesiones corta la racha');
  assert.strictEqual(C.rachaDescarga([s('2026-09-28', 4), s('2026-10-05', 4, true), s('2026-10-12', 4)]), 1, 'la descarga corta la racha');
  assert.strictEqual(C.rachaDescarga([s('2026-10-12', 4, true)]), 0);
  assert.strictEqual(C.rachaDescarga([]), 0);
  const r = C.descargaRecomendada([s('2026-09-07', 3), s('2026-09-14', 3), s('2026-09-21', 3), s('2026-09-28', 3), s('2026-10-05', 3), s('2026-10-12', 3)], 6);
  assert.deepStrictEqual(r, { racha: 6, cada: 6, recomendar: true });
  assert.strictEqual(C.descargaRecomendada([s('2026-10-12', 3)], 6).recomendar, false);
});

prueba('las series de descarga bajan al 60% con mínimo 2', () => {
  assert.strictEqual(C.seriesDescarga(4, 0.6), 2);
  assert.strictEqual(C.seriesDescarga(3, 0.6), 2);
  assert.strictEqual(C.seriesDescarga(5, 0.6), 3);
  assert.strictEqual(C.seriesDescarga(1, 0.6), 1);
  assert.strictEqual(C.seriesDescarga(0, 0.6), 0);
  assert.strictEqual(C.seriesDescarga(4, 0.5), 2);
});

prueba('normalizar lee descargaCada y factorDescarga con límites', () => {
  assert.strictEqual(C.normalizar({}).descargaCada, 6);
  assert.strictEqual(C.normalizar({ descargaCada: '8' }).descargaCada, 8);
  assert.strictEqual(C.normalizar({ descargaCada: 99 }).descargaCada, 6);
  assert.strictEqual(C.normalizar({ factorDescarga: 0.5 }).factorDescarga, 0.5);
  assert.strictEqual(C.normalizar({ factorDescarga: 2 }).factorDescarga, 0.6);
});

prueba('cardio aparte: los descansos de los días de cardio reciben el día tipo de cardio, menos los pasados', () => {
  const plan = C.armar(['a', 'b', 'c', 'd'], 0, [0, 3, 4, 6]);
  C.conCardio(plan, { tipo: 'cardio', dias: [2, 5] }, [2], []);
  assert.strictEqual(plan.dias[2].accion, 'descanso', 'el miércoles ya pasó: se queda en descanso');
  assert.deepStrictEqual(plan.dias[5], { i: 5, accion: 'tipo', tipo: 'cardio', cardio: true });
  assert.strictEqual(plan.dias[1].accion, 'descanso', 'el martes no es día de cardio');
  assert.strictEqual(plan.dias[0].accion, 'tipo', 'los días de fuerza no cambian');
  const sin = C.armar(['a', 'b'], 0, [0, 3]); C.conCardio(sin, { tipo: null, dias: [2, 5] }); assert.strictEqual(sin.dias[2].accion, 'descanso', 'sin día tipo de cardio no pasa nada');
  const re = C.reorganizar(['a', 'b'], 0, [{ i: 5, tipo: 'cardio', hecho: false, pasado: false, contenido: true }], [0, 3]);
  assert.deepStrictEqual(re.reemplazados, [5], 'reorganizar marcaría el sábado como reemplazado');
  C.conCardio(re, { tipo: 'cardio', dias: [5] }, [], [5]);
  assert.deepStrictEqual(re.reemplazados, [], 'pero si ya tenía el cardio no se avisa como reemplazo');
  const cfg = C.normalizar({ cardio: { tipo: 't1', dias: [5, 2, 9] } });
  assert.deepStrictEqual(cfg.cardio, { tipo: 't1', dias: [2, 5], configurado: true });
  assert.deepStrictEqual(C.normalizar({}).cardio, { tipo: null, dias: [2, 5], configurado: false }, 'por defecto miércoles y sábado, sin día tipo');
});

/* Torso B del 15 nov 2026: A y B eran triseries; el tercero de cada una pasa a una superserie D al final */
const TB = () => [
  { k: '1', ex: 'inclinado', g: 'A', rest: '0:30', kg: '35', sets: '3' },
  { k: '2', ex: 'laterales', g: 'A', rest: '0:30', kg: '15' },
  { k: '3', ex: 'jaloncuerda', g: 'A', rest: '0:30', kg: '40', sug: '38>40', note: 'Sentado en el piso' },
  { k: '4', ex: 'fondos', g: 'B', rest: '1:00' },
  { k: '5', ex: 'remomanc', g: 'B', rest: '1:00', kg: '20' },
  { k: '6', ex: 'rueda', g: 'B', rest: '1:00' },
  { k: '7', ex: 'facepull', g: 'C', rest: '0:30' },
  { k: '8', ex: 'martillo', g: 'C', rest: '0:30' }
];
const OP_TB = { sacar: [['A', 3], ['B', 3]], tamano: 3, nueva: 'D', descansos: { A: '1:30', D: '1:30' }, esCardio: x => x.ex === 'correr' };

prueba('grupo nuevo al final: las triseries A y B pasan a superseries y su tercero forma la D', () => {
  const antes = TB(), copia = JSON.parse(JSON.stringify(antes));
  const r = C.grupoNuevoAlFinal(antes, OP_TB);
  assert.deepStrictEqual(r.map(x => x.ex + ':' + x.g), ['inclinado:A', 'laterales:A', 'fondos:B', 'remomanc:B', 'facepull:C', 'martillo:C', 'jaloncuerda:D', 'rueda:D']);
  assert.deepStrictEqual(r.map(x => x.rest), ['1:30', '1:30', '1:00', '1:00', '0:30', '0:30', '1:30', '1:30'], 'A y D en 1:30; B y C como estaban');
  const j = r.find(x => x.ex === 'jaloncuerda');
  assert.deepStrictEqual([j.k, j.kg, j.sug, j.note], ['3', '40', '38>40', 'Sentado en el piso'], 'el ejercicio movido conserva su peso, su propuesta y su nota');
  assert.deepStrictEqual(antes, copia, 'la lista de entrada no cambia');
});

prueba('grupo nuevo al final: el cardio se queda donde estaba y no cuenta', () => {
  const items = TB(); items.splice(3, 0, { k: 'c', ex: 'correr', min: '20' });
  const r = C.grupoNuevoAlFinal(items, OP_TB);
  assert.strictEqual(r[3].ex, 'correr', 'el cardio sigue en su lugar');
  assert.deepStrictEqual(r.filter(x => x.ex !== 'correr').map(x => x.g).join(''), 'AABBCCDD');
});

prueba('grupo nuevo al final: si la forma no es la esperada no adivina y devuelve null', () => {
  const ya = C.grupoNuevoAlFinal(TB(), OP_TB);
  assert.strictEqual(C.grupoNuevoAlFinal(ya, OP_TB), null, 'aplicarlo dos veces no hace nada (ya existe la D)');
  const dos = TB().filter(x => x.ex !== 'jaloncuerda');
  assert.strictEqual(C.grupoNuevoAlFinal(dos, OP_TB), null, 'A con dos ejercicios');
  const partido = TB(); partido[1].g = '';
  assert.strictEqual(C.grupoNuevoAlFinal(partido, OP_TB), null, 'A partido en dos tramos');
  const sinB = TB().map(x => (x.g === 'B' ? Object.assign({}, x, { g: '' }) : x));
  assert.strictEqual(C.grupoNuevoAlFinal(sinB, OP_TB), null, 'sin grupo B');
  assert.strictEqual(C.grupoNuevoAlFinal([], OP_TB), null, 'día vacío');
});

/* PAUSA y BLOQUE AL INICIO (13 dic 2026): pierna en pausa por la tendinitis rotuliana; bloque de cadera al volver */
const PZ = { tipos: ['pa', 'pb'], hasta: '2027-01-11', motivo: 'la terapia de rodilla' };
prueba('normalizar conserva una pausa bien formada y descarta una rota', () => {
  assert.deepStrictEqual(C.normalizar({ orden: ['pa'], pausa: PZ }).pausa, PZ);
  assert.strictEqual(C.normalizar({ pausa: { tipos: [], hasta: '2027-01-11' } }).pausa, undefined, 'sin tipos');
  assert.strictEqual(C.normalizar({ pausa: { tipos: ['pa'], hasta: '11 ene' } }).pausa, undefined, 'fecha ilegible');
  assert.strictEqual(C.normalizar({}).pausa, undefined, 'sin pausa');
});
prueba('pausaActiva: solo en semanas que empiezan antes de hasta', () => {
  assert.strictEqual(C.pausaActiva(PZ, '2027-01-04'), true);
  assert.strictEqual(C.pausaActiva(PZ, '2027-01-11'), false, 'la semana de hasta ya no está en pausa');
  assert.strictEqual(C.pausaActiva(undefined, '2026-12-14'), false);
});
prueba('conPausa: los pasos pausados quedan en pausa, el ciclo sigue su orden y el cardio no toma esos días', () => {
  const orden = ['pa', 'tb', 'pb', 'ta'];
  const plan = C.conCardio(C.conPausa(C.armar(orden, 0, [0, 3, 4, 6]), PZ, '2026-12-14', []), { tipo: 'cd', dias: [0, 2, 5] }, [], []);
  assert.deepStrictEqual(plan.dias.map(x => x.accion + (x.tipo ? ':' + x.tipo : '')), ['pausa:pa', 'descanso', 'tipo:cd', 'tipo:tb', 'pausa:pb', 'tipo:cd', 'tipo:ta']);
  assert.strictEqual(plan.siguiente, 0, 'el puntero avanza por los cuatro pasos');
  const fuera = C.conPausa(C.armar(orden, 0, [0, 3, 4, 6]), PZ, '2027-01-11', []);
  assert.deepStrictEqual(fuera.dias.filter(x => x.accion === 'tipo').map(x => x.tipo), orden, 'terminada la pausa, vuelve la pierna');
});
prueba('conPausa al reorganizar: un día hecho no se toca y uno que ya tenía la pierna se marca como reemplazado', () => {
  const dias = [{ i: 0, tipo: 'pa', hecho: true }, { i: 3, tipo: 'tb', contenido: true }, { i: 4, tipo: 'pb', contenido: true }];
  const plan = C.conPausa(C.reorganizar(['pa', 'tb', 'pb', 'ta'], 0, dias, [3, 4, 6]), PZ, '2026-12-14', [0]);
  assert.deepStrictEqual(plan.dias.filter(x => x.accion !== 'descanso').map(x => x.i + x.accion), ['0mantener', '3mantener', '4pausa', '6tipo']);
  assert.ok(plan.reemplazados.indexOf(4) >= 0);
});
prueba('grupoAlInicio: el bloque nuevo entra como A y los grupos que había corren una letra', () => {
  const items = [{ ex: 'sentadilla', g: '' }, { ex: 'hipthrust', g: 'A' }, { ex: 'femoral', g: 'A' }, { ex: 'pared', g: 'C' }];
  const r = C.grupoAlInicio(items, [{ ex: 'almeja', rest: '' }, { ex: 'aducpelota', rest: '0:45' }]);
  assert.deepStrictEqual(r.map(x => x.ex + ':' + x.g), ['almeja:A', 'aducpelota:A', 'sentadilla:', 'hipthrust:B', 'femoral:B', 'pared:D']);
  assert.strictEqual(items[1].g, 'A', 'la lista de entrada no cambia');
  assert.strictEqual(C.grupoAlInicio(r, [{ ex: 'almeja' }]), null, 'si el ejercicio ya está, no lo repite');
  assert.strictEqual(C.grupoAlInicio([{ ex: 'x', g: 'Z' }], [{ ex: 'almeja' }]), null, 'sin letra libre');
});

console.log(n + ' pruebas pasadas' + (process.exitCode ? ', con fallos' : ''));
