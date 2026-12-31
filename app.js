// Marcador de telefunken. Todo se guarda en este dispositivo (localStorage).
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RONDAS = ['Trío', '2 tríos', 'Cuadra', '2 cuadras', 'Quina', 'Chueca', 'Escalera'];
const MIN = 2, MAX = 8, FICHAS = 13, TRIO = 0, CLAVE = 'telefunken.v1';

/* ---------- Datos ---------- */
// Ojo: se ejecuta al arrancar, antes que los const de más abajo. Usar aquí solo funciones declaradas con «function».
function lee() {
  let texto = null;
  try { texto = localStorage.getItem(CLAVE); } catch {}
  if (!texto) return { estilo: 'retro', partidas: [] };
  try {
    const d = JSON.parse(texto);
    delete d.iconos;
    // El valor inicial era 5: pasa a 13 donde las compras nunca se activaron
    [d, ...d.partidas].forEach(o => { if (o.fichas && !o.fichas.activo && o.fichas.n === 5) o.fichas.n = FICHAS; });
    d.partidas.forEach(completa);
    return d;
  } catch (e) {
    // Si algo falla, se aparta una copia intacta para que guardar no la pise
    console.error('No se pudieron leer las partidas', e);
    try { if (!localStorage.getItem(CLAVE + '.copia')) localStorage.setItem(CLAVE + '.copia', texto); } catch {}
    return { estilo: 'retro', partidas: [] };
  }
}
// Añade lo que les falte a las partidas de versiones anteriores
function completa(p) {
  p.turno ??= p.rondas.filter(r => r.lista).length % p.jugadores.length;
  p.fichas ??= { activo: false, n: FICHAS }; p.enJuego ??= null;
  p.rondas.forEach(r => r.compras ??= p.jugadores.map(() => 0));
  p.empezo ??= true; p.grupo ??= p.id; p.mesa ??= 0;
  if (p.enJuego === null) { const m = p.rondas.findIndex(aMedias); if (m >= 0) p.enJuego = m; }
}
let datos = lee(), P = null; // P: partida abierta
function guarda() {
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); $('#error').hidden = true; } catch { $('#error').hidden = false; }
}
// Las rondas se juegan en cualquier orden: la elige el del turno (P.turno)
const rondaVacia = n => ({ base: Array(n).fill(null), seFue: null, turno: 0, noBajo: false, terremoto: false, lista: false, compras: Array(n).fill(0) });
function aMedias(r) { return !r.lista && (r.terremoto || r.seFue !== null || r.base.some(b => b)); }
// Una partida puede tener 1 o 2 mesas: comparten «grupo» y cada una lleva su propia tabla
const grupo = p => datos.partidas.filter(q => q.grupo === p.grupo).sort((a, b) => a.mesa - b.mesa);
const acabada = p => grupo(p).every(fin);
function crea(...mesas) {
  const ya = Date.now(), id = ya.toString(36);
  const nuevas = mesas.map((jugadores, k) => ({ id: k ? id + 'b' : id, grupo: id, mesa: k, creada: ya, cambio: ya, jugadores, turno: 0, empezo: false, enJuego: null, fichas: { activo: false, n: FICHAS, ...datos.fichas }, rondas: RONDAS.map(() => rondaVacia(jugadores.length)) }));
  datos.partidas.unshift(...nuevas); P = nuevas[0]; guarda();
}
// base = puntos de las cartas; el multiplicador se calcula siempre al mostrar
const factor = (r, j) => r.terremoto ? (j === r.turno ? 3 : 2) : (j === r.turno && r.noBajo ? 2 : 1);
const puntos = (r, j) => j === r.seFue ? 0 : (r.base[j] ?? 0) * factor(r, j);
const jugadas = p => p.rondas.filter(r => r.lista).length;
const fin = p => jugadas(p) === RONDAS.length;
const totales = p => p.jugadores.map((_, j) => p.rondas.reduce((s, r) => s + (r.lista ? puntos(r, j) : 0), 0));
// Fichas de compra: cada jugador tiene P.fichas.n para toda la partida
const usadas = (p, j) => p.rondas.reduce((s, r) => s + r.compras[j], 0);
const quedan = (p, j) => p.fichas.n - usadas(p, j);
const nombres = l => new Intl.ListFormat('es').format(l);
function lideres(p) { const t = totales(p), m = Math.min(...t); return p.jugadores.filter((_, j) => t[j] === m); }
const primeras = () => datos.partidas.filter(p => !p.mesa); // una por grupo
const ultimo = p => Math.max(...grupo(p).map(q => q.cambio));
const pendientes = () => primeras().filter(p => !acabada(p)).sort((a, b) => ultimo(b) - ultimo(a));
function resumen(p) {
  const a = jugadas(p), l = lideres(p), t = Math.min(...totales(p));
  if (fin(p)) return l.length > 1 ? `Empate de ${nombres(l)} con ${t}` : `Ganó ${l[0]} con ${t}`;
  const va = a ? (l.length > 1 ? `. Empatan ${nombres(l)}` : `. Va ganando ${l[0]}`) : '';
  return `Ronda ${a + 1} de 7${va}`;
}

/* ---------- Iconos: el número de lados es el de cartas ---------- */
const poli = (n, x, y, r) => `<polygon points="${Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (n === 4 ? Math.PI / 4 : 0) + i * 2 * Math.PI / n; return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`; }).join(' ')}"/>`;
const ICONOS = [poli(3, 30, 24, 19), poli(3, 16, 23, 15) + poli(3, 44, 23, 15), poli(4, 30, 20, 22), poli(4, 15, 20, 16) + poli(4, 45, 20, 16), poli(5, 30, 21, 19),
  '<path d="M6 30H23L37 11H54" fill="none" stroke-width="7" stroke-linecap="round"/>', '<path d="M20 3V37M40 3V37M20 10H40M20 20H40M20 30H40" fill="none" stroke-width="5" stroke-linecap="round"/>'];
ICONOS.push('<path d="M39 11C37 7 33 6 30 6 25 6 21 8 21 13 21 22 39 18 39 27 39 32 35 34 30 34 26 34 22 32 21 28M30 2V38" fill="none" stroke-width="4.6" stroke-linecap="round"/>'); // compras
const COMPRAS = 7;
const icono = i => `<svg class="ic" viewBox="0 0 60 40" aria-hidden="true"><g fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round">${ICONOS[i]}</g></svg>`;
const SISMO = '<svg class="gr" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.5 2A10 10 0 0 0 9.5 21.7L12 15 8 12ZM15.2 2.5A10 10 0 0 1 12.2 22L15 13.8 11 11Z"/></svg>';
const TRAZO = { menos: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>', mas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>', x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 19 19M19 5 5 19"/></svg>', borra: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h13v14H8L2 12ZM12 9l5 6M17 9l-5 6"/></svg>' };

/* ---------- Tabla ---------- */
const enMesa = q => P && $(`#mesas .mesa[data-id="${P.id}"] ${q}`);
function pintaTabla() {
  const g = grupo(P);
  $('#app').classList.toggle('dos-mesas', g.length > 1);
  $('#mesas').innerHTML = g.map(p => pintaMesa(p, g.length > 1)).join('');
}
// ver: solo la tabla, sin botones (para mirar partidas antiguas)
function pintaMesa(P, dos, ver = false) {
  const hay = jugadas(P) > 0, tot = totales(P), min = Math.min(...tot);
  const azar = () => `--r:${Math.random() * 160 | 0}`, h = dos ? 'h2' : 'h1';
  // Entre rondas no puede haber terremoto: en su lugar va «Siguiente ronda»
  const entre = !fin(P) && P.enJuego === null;
  return `<section class="mesa" data-id="${P.id}" ${dos ? `aria-label="Mesa ${P.mesa + 1}"` : ''}><header class="barra">
    <${h} class="marca">${dos ? `<small>Mesa ${P.mesa + 1}</small>` : ''}${esc(ver ? resumen(P) : fin(P) ? (dos ? resumen(P) : 'Telefunken') : `Turno de ${P.jugadores[P.turno]}`)}</${h}>
    <div class="acciones" ${ver ? 'hidden' : ''}><button class="sismo" ${fin(P) || entre ? 'hidden' : ''}>${SISMO}<span>Terremoto</span></button><button class="finalizar" ${fin(P) || entre ? 'hidden' : ''}>Finalizar ronda</button><button class="siguiente" ${entre ? '' : 'hidden'}>${P.empezo && jugadas(P) ? 'Siguiente ronda' : 'Elegir ronda'}</button></div></header>
  <div class="tele"><div class="tabla ${P.fichas.activo ? 'con-fichas' : ''}" data-n="${P.jugadores.length}" style="--n:${P.jugadores.length}">` +
    `<div class="f"><span></span>${P.jugadores.map(n => `<span class="nom"><b>${esc(n)}</b></span>`).join('')}</div>` +
    P.rondas.map((r, i) => {
      const cab = `<span class="ron">${icono(i)}<span>${RONDAS[i]}</span></span>`;
      if (!r.lista) return `<div class="f ${P.enJuego === i ? 'actual' : ''}" data-r="${i}">${cab}${P.jugadores.map(() => '<span class="v vacia"><span></span></span>').join('')}</div>`;
      const voz = P.jugadores.map((n, j) => `${n} ${puntos(r, j)}`).join(', ');
      return `<button class="f" data-r="${i}" aria-label="Corregir ${RONDAS[i]}${r.terremoto ? `, terremoto de ${esc(P.jugadores[r.seFue])}` : ''}. ${esc(voz)}">${cab}${P.jugadores.map((_, j) => {
        const c = j === r.seFue;
        return `<span class="v ${c ? 'cero' : ''}" style="${azar()}"><span>${puntos(r, j)}</span>${c && r.terremoto ? SISMO : ''}</span>`;
      }).join('')}</button>`;
    }).join('') +
    (P.fichas.activo ? `<button class="f fichas" aria-label="Anotar compras. ${esc(P.jugadores.map((n, j) => `${n} ${usadas(P, j)} de ${P.fichas.n}`).join(', '))}"><span class="ron">${icono(COMPRAS)}<span>Compras</span></span>${P.jugadores.map((_, j) => `<span class="fi">${usadas(P, j)} / ${P.fichas.n}</span>`).join('')}</button>` : '') +
    `<div class="f tot"><span class="ron">Total</span>${tot.map(p => `<span class="v ${hay && p === min ? 'lider' : ''}" style="${azar()}">${p}</span>`).join('')}</div></div></div></section>`;
}

/* ---------- Pantallas (la dirección guarda dónde estás: atrás y recargar funcionan) ---------- */
const boton = (a, t, sub, c = '') => `<button class="${c}" data-a="${a}">${sub ? `<b>${t}</b><small>${sub}</small>` : t}</button>`;
const volver = '<button class="volver" data-a="inicio">Volver</button>';
const PANTALLAS = {
  inicio() {
    const p = pendientes()[0];
    return `<h1>Telefunken</h1>${p ? boton(`abre:${p.id}`, 'Continuar partida', grupo(p).map((q, i, g) => `${g.length > 1 ? `Mesa ${i + 1}: ` : ''}${esc(nombres(q.jugadores))}<br>${esc(resumen(q))}`).join('<br>'), 'fuerte') : ''}
      ${boton('nueva', 'Nueva partida', '', p ? '' : 'fuerte')}${datos.partidas.length ? boton('partidas', 'Partidas antiguas') : ''}${boton('ajustes', 'Ajustes')}`;
  },
  nueva() {
    const dos = nueva.mesas > 1;
    const mesa = k => { const n = nueva.n[k], c = k ? 'n2' : 'n'; return `<div class="mesa-nueva" role="group" ${dos ? `aria-label="Mesa ${k + 1}"` : ''}>${dos ? `<h3>Mesa ${k + 1}</h3>` : ''}<h2 id="cuantos${k}">¿Cuántos juegan?</h2>
      <div class="cuantos" role="group" aria-labelledby="cuantos${k}">${Array.from({ length: MAX - MIN + 1 }, (_, i) => `<button type="button" data-a="${c}:${i + MIN}" aria-pressed="${i + MIN === n}">${i + MIN}</button>`).join('')}</div>
      <h2>Nombres, en el orden de la mesa</h2>
      <div class="campos">${Array.from({ length: n }, (_, i) => `<label><span>${i + 1}</span><input id="${'jk'[k]}${i}" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="next" aria-label="Jugador ${i + 1}${dos ? ` de la mesa ${k + 1}` : ''}" placeholder="Jugador ${i + 1}" value="${esc(nueva.nombres[k][i] ?? '')}"></label>`).join('')}</div></div>`; };
    return `${volver}<h1>Nueva partida</h1><div class="cuantas" role="group" aria-label="Cuántas mesas">${[1, 2].map(m => `<button data-a="mesas:${m}" aria-pressed="${m === nueva.mesas}">${m === 1 ? '1 mesa' : '2 mesas'}</button>`).join('')}</div>
      <form id="form" novalidate><div class="mesas-nuevas">${mesa(0)}${dos ? mesa(1) : ''}</div>
      <p class="fallo" id="fallo" role="alert"></p><button class="fuerte" type="submit">Empezar partida</button></form>`;
  },
  partidas() {
    const l = primeras().sort((a, b) => b.creada - a.creada);
    const fecha = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' });
    if (!l.length) editando = false;
    const fila = p => `<button data-a="ver:${p.id}" class="${acabada(p) ? '' : 'media'}">${grupo(p).map((q, i, g) => `<b>${g.length > 1 ? `Mesa ${i + 1}: ` : ''}${esc(resumen(q))}</b><small>${esc(nombres(q.jugadores))}</small>`).join('')}<small>${fecha.format(p.creada)}${acabada(p) ? '' : ', sin terminar'}</small></button>`;
    return `<div class="arriba">${volver}${l.length ? `<button class="volver" data-a="edita" aria-pressed="${editando}">${editando ? 'Listo' : 'Editar'}</button>` : ''}</div><h1>Partidas antiguas</h1>${l.length ? `<div class="antiguas">${l.map(p => editando ? `<div class="editable">${fila(p)}<button class="quitar" data-a="quitar:${p.id}" aria-label="Borrar partida: ${esc(resumen(p))}">Borrar</button></div>` : fila(p)).join('')}</div>` : '<p>Todavía no hay partidas.</p>'}`;
  },
  final() {
    const g = grupo(P), dos = g.length > 1;
    const podio = P => { const t = totales(P), l = lideres(P), orden = P.jugadores.map((n, j) => [n, t[j]]).sort((a, b) => a[1] - b[1]);
      return `<div>${dos ? `<h2>Mesa ${P.mesa + 1}</h2>` : ''}<h1>${l.length > 1 ? `Empate de ${esc(nombres(l))}` : `Ganó ${esc(l[0])}`}</h1>
      <ol class="podio">${orden.map(([n, p]) => `<li class="${p === orden[0][1] ? 'gana' : ''}"><i>${orden.findIndex(o => o[1] === p) + 1}</i><b>${esc(n)}</b><span>${p}</span></li>`).join('')}</ol></div>`; };
    return `<div class="finales">${g.map(podio).join('')}</div>
      ${boton('revancha', 'Jugar otra vez', '', 'fuerte')}${boton('tabla', dos ? 'Ver las tablas' : 'Ver la tabla')}${boton('inicio', 'Ir al inicio')}`;
  },
};
const nueva = { mesas: 1, n: [4, 4], nombres: [[], []] };
let editando = false; // Partidas antiguas en modo borrar
let luz = null;
async function pantallaEncendida(si) {
  try { if (si && !luz) { luz = await navigator.wakeLock?.request('screen'); luz?.addEventListener('release', () => luz = null); } else if (!si) await luz?.release(); } catch {}
}
let vista = '';
function pinta() {
  let [v, id] = location.hash.slice(1).split(/-(.*)/);
  if (id) P = datos.partidas.find(p => p.id === id) ?? null;
  if ((v === 'tabla' || v === 'final') && !(id && P)) v = 'inicio';
  if (v === 'final' && !acabada(P)) v = 'tabla';
  if (v !== 'tabla' && !PANTALLAS[v]) v = 'inicio';
  const cambia = vista !== v; vista = v;
  $('#app').hidden = v !== 'tabla'; $('#hoja').hidden = v === 'tabla';
  if (v === 'tabla') pintaTabla(); else { $('#hoja').innerHTML = PANTALLAS[v](); $('#hoja').dataset.v = v; $('#hoja').classList.toggle('ancha', (v === 'nueva' && nueva.mesas > 1) || (v === 'final' && grupo(P).length > 1)); if (cambia) $('#hoja').scrollTop = 0; }
  pantallaEncendida(v === 'tabla');
  if (v === 'tabla') empiezaMesa();
}
// Pregunta quién empieza en la mesa que falte
function empiezaMesa() {
  const q = grupo(P).find(p => !p.empezo);
  if (q && $('#panel').hidden) { P = q; muestra(quienEmpieza); }
}
function ve(v) { if (!$('#panel').hidden) cierra(); if (location.hash.slice(1) === v) pinta(); else location.hash = v; }
const veTabla = () => ve(`tabla-${P.id}`);
addEventListener('hashchange', () => { if (!$('#panel').hidden) cierra(); pinta(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) pantallaEncendida(vista === 'tabla'); });
// La misma app abierta en otra pestaña
addEventListener('storage', e => { if (e.key !== CLAVE) return; datos = lee(); if ($('#panel').hidden && vista !== 'nueva') pinta(); });

const recoge = () => document.querySelectorAll('#form input').forEach(c => nueva.nombres['jk'.indexOf(c.id[0])][+c.id.slice(1)] = c.value.trim());
$('#hoja').onclick = e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const [a, x] = b.dataset.a.split(':');
  if (a === 'abre') { P = datos.partidas.find(p => p.id === x); ve(`${acabada(P) ? 'final' : 'tabla'}-${x}`); }
  else if (a === 'ver') { P = datos.partidas.find(p => p.id === x); muestra(captura); }
  else if (a === 'quitar') { P = datos.partidas.find(p => p.id === x); muestra(borrar); }
  else if (a === 'edita') { editando = !editando; pinta(); $('[data-a=edita]').focus(); }
  else if (a === 'partidas') { editando = false; ve('partidas'); }
  else if (a === 'nueva') { const g = datos.partidas[0] ? grupo(datos.partidas[0]) : []; nueva.mesas = g.length || 1; [0, 1].forEach(k => { if (g[k]) { nueva.nombres[k] = [...g[k].jugadores]; nueva.n[k] = g[k].jugadores.length; } }); ve('nueva'); }
  else if (a === 'n' || a === 'n2' || a === 'mesas') { recoge(); if (a === 'mesas') nueva.mesas = +x; else nueva.n[a === 'n' ? 0 : 1] = +x; const y = $('#hoja').scrollTop; pinta(); $('#hoja').scrollTop = y; $(`[data-a="${a}:${x}"]`).focus({ preventScroll: true }); }
  else if (a === 'revancha') { crea(...grupo(P).map(p => [...p.jugadores])); veTabla(); }
  else if (a === 'tabla') veTabla();
  else if (a === 'ajustes') muestra(ajustes);
  else ve(a);
};
$('#hoja').addEventListener('submit', e => {
  e.preventDefault(); recoge();
  const mesas = nueva.nombres.slice(0, nueva.mesas).map((l, k) => l.slice(0, nueva.n[k])), l = mesas.flat(), vacio = l.findIndex(n => !n);
  const rep = l.findIndex((n, i) => n && l.findIndex(m => m.toLowerCase() === n.toLowerCase()) < i), malo = vacio >= 0 ? vacio : rep;
  const campos = document.querySelectorAll('#form input'); campos.forEach((c, i) => c.setAttribute('aria-invalid', i === malo));
  if (malo >= 0) { $('#fallo').textContent = vacio >= 0 ? `Falta el nombre: ${campos[malo].getAttribute('aria-label').toLowerCase()}` : `${l[malo]} está repetido`; campos[malo].focus(); return; }
  crea(...mesas); navigator.storage?.persist?.().catch(() => {}); veTabla();
});
$('#hoja').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  const c = [...document.querySelectorAll('#form input')], sig = c[c.indexOf(e.target) + 1]; if (sig) { e.preventDefault(); sig.focus(); sig.select(); }
});

/* ---------- Panel: menú, ajustes y anotar ---------- */
let ed = null, dedonde = null; // ed: { i, r, sel, tocada }
const cualMesa = () => P && grupo(P).length > 1 ? `<small>Mesa ${P.mesa + 1}</small>` : '';
const cab = t => `<div class="cab"><h2 id="titulo">${t}</h2><button class="x" data-a="x" aria-label="Cerrar">${TRAZO.x}</button></div>`;
function pon(html, c = '') { $('#panel').className = `panel ${c} `;
  $('#panel').innerHTML = html; }
function muestra(dibuja) {
  dedonde = document.activeElement;
  $('#velo').hidden = $('#panel').hidden = false; $('#app').inert = $('#hoja').inert = true;
  dibuja(); $('#panel .x').focus();
}
function cierra() {
  // Una ronda a medias se conserva; una corrección sin guardar se descarta
  if (ed && !P.rondas[ed.i].lista && ed.tocada) { P.rondas[ed.i] = ed.r; P.cambio = Date.now(); guarda(); }
  const r = ed?.i; ed = null;
  $('#velo').hidden = $('#panel').hidden = true; $('#app').inert = $('#hoja').inert = false;
  if (vista === 'tabla') pintaTabla();
  const c = dedonde?.classList?.[0];
  (r !== undefined ? enMesa(`[data-r="${r}"]`) : dedonde?.isConnected ? dedonde : c && enMesa('.' + c))?.focus?.({ preventScroll: true });
}
function menu() {
  pon(cab('Menú') + `<div class="lista">${boton('x', 'Continuar')}${grupo(P).map((p, i, g) => fin(p) ? '' : boton(`ronda:${p.id}`, `Cambiar ronda${g.length > 1 ? `, mesa ${i + 1}` : ''}`)).join('')}${acabada(P) ? boton('final', 'Ver resultado') : ''}${boton('fichas', 'Compras', P.fichas.activo ? `Activadas, ${P.fichas.n} por jugador` : 'Desactivadas')}${boton('ajustes', 'Ajustes')}${boton('inicio', 'Guardar y salir')}${boton('borrar', 'Borrar partida', '', 'suave')}</div>`);
}
const pasos = (k, v, menos, mas, voz) => `<span class="pasos"><button data-a="menos:${k}" aria-label="Quitar una${voz}" ${menos ? '' : 'disabled'}>${TRAZO.menos}</button><b>${v}</b><button data-a="mas:${k}" aria-label="Sumar una${voz}" ${mas ? '' : 'disabled'}>${TRAZO.mas}</button></span>`;
const minFichas = () => Math.max(1, ...grupo(P).flatMap(p => p.jugadores.map((_, j) => usadas(p, j))));
function fichas() {
  const { activo, n } = P.fichas;
  pon(cab('Compras') + `<p>Actívalas si no tienen fichas físicas. Las compras se anotan aquí.</p>
  <div class="dos" role="group" aria-label="Compras">${[['si', 'Activadas', activo], ['no', 'Desactivadas', !activo]].map(([k, t, on]) => `<button class="opc" data-a="fichas:${k}" aria-pressed="${on}">${t}</button>`).join('')}</div>
  ${activo ? `<div class="linea"><span>Compras por jugador<small>Para toda la partida</small></span>${pasos('n', n, n > minFichas(), n < 30, ' compra por jugador')}</div><p class="nota">En trío no se puede comprar.</p>` : ''}`);
}
// Las compras se apuntan en la ronda que se está jugando; en trío no se compra
let compraDe = null; // ronda cuyas compras se ven: la que se juega o una ya jugada
function compras() {
  const i = compraDe;
  if (i === TRIO) return pon(cab('Compras' + cualMesa()) + '<p>En trío no se puede comprar.</p>');
  const r = P.rondas[i];
  pon(`<div class="cab"><h2 id="titulo">${icono(COMPRAS)}Compras${cualMesa()}</h2><button class="x" data-a="x" aria-label="Cerrar">${TRAZO.x}</button></div>
  <h3>Compras en ${RONDAS[i].toLowerCase()}</h3><div class="compras">${P.jugadores.map((n, j) => { const q = quedan(P, j); return `<div class="linea"><span>${esc(n)}<small>${usadas(P, j)} / ${P.fichas.n} compras</small></span>${pasos(j, r.compras[j], r.compras[j] > 0, q > 0, ` compra de ${esc(n)}`)}</div>`; }).join('')}</div>`, 'compra');
}
// La tabla de una partida antigua, como una captura: no se puede tocar
function captura() {
  const g = grupo(P), dos = g.length > 1;
  pon(cab(new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' }).format(P.creada)) + `<div class="capturas ${dos ? 'dos-mesas' : ''}" inert>${g.map(p => pintaMesa(p, dos, true)).join('')}</div>${acabada(P) ? '' : boton(`abre:${P.id}`, 'Continuar esta partida', '', 'ok')}`, 'captura');
}
function borrar() {
  pon(cab('¿Borrar esta partida?') + `<p>Se pierden los puntos de ${esc(nombres(grupo(P).flatMap(p => p.jugadores)))}. No se puede deshacer.</p><div class="lista">${boton(vista === 'tabla' ? 'menu' : 'x', 'Conservar partida')}${boton('borrarsi', 'Borrar partida', '', 'peligro')}</div>`);
}
// Desde el inicio: cómo empiezan las compras en las partidas nuevas
const deFabrica = () => ({ activo: false, n: FICHAS, ...datos.fichas });
function comprasNuevas() {
  const { activo, n } = deFabrica();
  return `<h3 id="com">Compras en las partidas nuevas</h3><div class="dos" role="group" aria-labelledby="com">${[['si', 'Activadas', activo], ['no', 'Desactivadas', !activo]].map(([k, t, on]) => `<button class="opc" data-a="nuevas:${k}" aria-pressed="${on}">${t}</button>`).join('')}</div>
  ${activo ? `<div class="linea"><span>Compras por jugador<small>Para toda la partida</small></span>${pasos('nuevas', n, n > 1, n < 30, ' compra por jugador')}</div>` : ''}<p class="nota">Actívalas si no tienen fichas físicas.</p>`;
}
function ajustes() {
  pon(cab('Ajustes') + `<h3 id="est">Estilo</h3><div class="dos" role="group" aria-labelledby="est">${[['retro', 'Retro'], ['noche', 'Noche']].map(([k, n]) => `<button class="opc" data-a="estilo:${k}" aria-pressed="${datos.estilo === k}">${n}</button>`).join('')}</div>${vista === 'tabla' ? '' : comprasNuevas()}`);
}
function estilo(k) {
  document.documentElement.dataset.estilo = k;
  $('meta[name=theme-color]').content = k === 'noche' ? '#111718' : '#f7f2e8';
}
// quien: jugador que se fue con 0 (o que hizo el terremoto). Sin él, se corrige una ronda ya jugada
function anota(i, quien = null, terremoto = false) {
  const r = structuredClone(P.rondas[i]);
  if (!r.lista && !aMedias(r)) r.turno = P.turno;
  if (terremoto) { r.terremoto = true; r.noBajo = false; }
  ed = { i, r, sel: 0, tocada: quien !== null, error: '' };
  if (quien !== null) ponQuien(quien);
  ed.sel = sinPuntos() ?? P.jugadores.findIndex((_, j) => j !== r.seFue);
  if ($('#panel').hidden) muestra(panelRonda); else { panelRonda(); $('#panel .x').focus(); }
}
function ponQuien(j) { const { r } = ed; r.seFue = j; r.base[j] = null; if (j === r.turno) r.noBajo = false; }
function finaliza() {
  const r = P.rondas[P.enJuego];
  if (r.terremoto && r.seFue !== null) anota(P.enJuego, r.seFue, true); // ya se sabe quién se fue
  else muestra(quienSeFue);
}
// Al empezar cada ronda, el del turno elige cuál juega
let trasElegir = null;
function eligeRonda() {
  pon(`<div class="cab"><h2 id="titulo">${esc(P.jugadores[P.turno])}, ¿qué ronda juegas?${cualMesa()}</h2><button class="x" data-a="x" aria-label="Cerrar">${TRAZO.x}</button></div>
  <div class="rondas">${P.rondas.map((r, i) => r.lista ? '' : `<button data-a="juega:${i}" aria-pressed="${P.enJuego === i}">${icono(i)}<span>${RONDAS[i]}</span></button>`).join('')}</div>
`, 'pop');
}
function preguntaRonda(luego = null) { trasElegir = luego; if ($('#panel').hidden) muestra(eligeRonda); else { eligeRonda(); $('#panel .x').focus(); } }
const tarjetas = (a, titulo) => pon(cab(titulo + cualMesa()) + `<div class="rondas quienes" style="--c:${Math.min(4, P.jugadores.length)}">${P.jugadores.map((n, j) => `<button data-a="${a}:${j}"><span>${esc(n)}</span></button>`).join('')}</div>`, 'pop');
const quienEmpieza = () => tarjetas('empieza', '¿Quién empieza?');
const quienSeFue = () => tarjetas('sefue', '¿Quién se fue?');
const quienTerremoto = () => tarjetas('hizo', '¿Quién hizo el terremoto?');
// Al terminar la última ronda de una mesa
function hasGanado() {
  const l = lideres(P);
  pon(`<button class="x" data-a="x" aria-label="Cerrar">${TRAZO.x}</button><h2 id="titulo">${cualMesa()}<b>${esc(nombres(l))},</b><span>¡${l.length > 1 ? 'han' : 'has'} ganado!</span></h2><p>Con ${Math.min(...totales(P))} puntos</p>${boton('x', acabada(P) ? 'Ver resultado' : 'Volver a las mesas', '', 'ok')}`, 'ganador');
}
// Pide la ronda; si solo queda una, la pone en juego sin preguntar
function siguienteRonda() {
  if (!P.empezo) return muestra(quienEmpieza);
  const libres = P.rondas.flatMap((r, i) => r.lista ? [] : [i]);
  if (libres.length === 1) { ponEnJuego(libres[0]); pintaTabla(); } else preguntaRonda();
}
// Si se cambia de ronda a mitad, lo ya anotado se va con ella
function ponEnJuego(i) {
  const v = P.enJuego;
  if (v !== null && v !== i) [P.rondas[v], P.rondas[i]] = [P.rondas[i], P.rondas[v]];
  if (i === TRIO) P.rondas[i].compras.fill(0);
  P.enJuego = i; P.cambio = Date.now(); guarda();
}
function abreCompras() { compraDe = P.enJuego; if (compraDe === null) preguntaRonda('compras'); else muestra(compras); }
// Jugador que falta por anotar, empezando después del elegido
function sinPuntos() {
  const n = P.jugadores.length, { r, sel } = ed;
  for (let k = 0; k < n; k++) { const j = (sel + k) % n; if (j !== r.seFue && !r.base[j]) return j; }
  return null;
}
const malPuntos = v => v % 5 !== 0; // en telefunken todo va de 5 en 5
function panelRonda() {
  const { i, r, sel, error } = ed, lista = P.rondas[i].lista;
  const faltaOtro = P.jugadores.some((_, j) => j !== r.seFue && j !== sel && !r.base[j]);
  pon(`<div class="cab"><h2 id="titulo">${icono(i)}${RONDAS[i]}${cualMesa()}</h2>${r.terremoto ? '<button class="tag" data-a="quita">Quitar terremoto</button>' : ''}<button class="x" data-a="x" aria-label="Cerrar">${TRAZO.x}</button></div>
  <div class="quien">${P.jugadores.map((n, j) => {
    const k = factor(r, j), b = r.base[j], turno = j === r.turno, nota = turno ? '<small>De turno</small>' : '';
    if (j === r.seFue) return `<div class="jug"><div class="n"><span>${esc(n)}${nota}</span><strong class="gana">${r.terremoto ? 'Terremoto' : 'Se fue'}</strong></div></div>`;
    const val = `<strong>${b === null ? '–' : k > 1 ? `${b * k}<small>${b} x${k}</small>` : b}</strong>`;
    return `<div class="jug ${j === sel ? 'sel' : ''}"><button class="n" data-a="j:${j}" aria-pressed="${j === sel}"><span>${esc(n)}${nota}</span>${val}</button>${turno && !r.terremoto ? `<button class="no" data-a="nobajo" aria-pressed="${r.noBajo}">No se<br>bajó x2</button>` : ''}</div>`;
  }).join('')}</div>
  <div class="tecl" role="group" aria-label="Puntos de ${esc(P.jugadores[sel])}">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button data-a="d:${d}">${d}</button>`).join('')}<button class="t0" data-a="d:0">0</button><button class="tb" data-a="borra" aria-label="Borrar número">${TRAZO.borra}</button></div>
  <div class="falta ${error ? 'mal' : ''}" role="status">${esc(error)}</div>
  ${lista ? `<div class="pie"><button data-a="vacia">Vaciar ronda</button><button data-a="otrofue">Cambiar quién se fue</button>${P.fichas.activo && i !== TRIO ? '<button data-a="compras">Compras</button>' : ''}</div>` : ''}
  <button class="ok" data-a="ok">${faltaOtro ? 'Siguiente jugador' : 'Guardar ronda'}</button>`, 'anota');
  const e = $('.jug.sel'), q = $('.quien'); // solo la lista, nunca la página
  if (e.offsetTop < q.scrollTop || e.offsetTop + e.offsetHeight > q.scrollTop + q.clientHeight) q.scrollTop = e.offsetTop - 8;
}
// Pasa al siguiente o guarda; no deja seguir con un número que no sea múltiplo de 5
function avanza() {
  const { r, sel } = ed, malo = malPuntos(r.base[sel] ?? 0) ? sel : null;
  if (malo !== null) { ed.error = `${r.base[sel]} no vale: solo múltiplos de 5`; return; }
  const j = sinPuntos();
  if (j === sel) { ed.error = `Faltan los puntos de ${P.jugadores[j]}`; return; }
  if (j !== null) { ed.sel = j; return; }
  const otro = r.base.findIndex((b, k) => k !== r.seFue && malPuntos(b));
  if (otro >= 0) { ed.sel = otro; ed.error = `${r.base[otro]} no vale: solo múltiplos de 5`; return; }
  return true;
}
$('#panel').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const [a, x] = b.dataset.a.split(':');
  if (a === 'x') return cierra();
  if (a === 'ajustes' || a === 'borrar' || a === 'menu') { ({ ajustes, borrar, menu })[a](); return $('#panel .x').focus(); }
  if (a === 'nuevas' || x === 'nuevas') {
    const f = deFabrica(); if (a === 'nuevas') f.activo = x === 'si'; else f.n = Math.min(30, Math.max(1, f.n + (a === 'mas' ? 1 : -1)));
    datos.fichas = f; guarda(); ajustes(); const q = $(`#panel [data-a="${b.dataset.a}"]`); return (q.disabled ? $('#panel .x') : q).focus({ preventScroll: true });
  }
  if (a === 'fichas' || a === 'mas' || a === 'menos') {
    const d = a === 'mas' ? 1 : -1;
    if (a === 'fichas') { if (x) P.fichas.activo = x === 'si'; }
    else if (x === 'n') P.fichas.n = Math.min(30, Math.max(minFichas(), P.fichas.n + d));
    else if (d < 0 || quedan(P, +x) > 0) P.rondas[compraDe].compras[x] = Math.max(0, P.rondas[compraDe].compras[x] + d);
    grupo(P).forEach(p => p.fichas = { ...P.fichas }); // las dos mesas juegan con la misma cantidad
    datos.fichas = { ...P.fichas }; P.cambio = Date.now(); guarda();
    if (a === 'fichas' || x === 'n') fichas(); else compras();
    const q = $(`#panel [data-a="${b.dataset.a}"]`);
    return (q && !q.disabled ? q : $('#panel .x')).focus({ preventScroll: true });
  }
  if (a === 'estilo') { datos.estilo = x; estilo(x); guarda(); ajustes(); return $(`#panel [data-a="${b.dataset.a}"]`).focus(); }
  if (a === 'inicio') return ve('inicio');
  if (a === 'final') return ve(`final-${P.id}`);
  if (a === 'abre') return ve(`tabla-${x}`);
  if (a === 'borrarsi') { datos.partidas = datos.partidas.filter(p => p.grupo !== P.grupo); guarda(); ed = null; $('#velo').hidden = $('#panel').hidden = true; $('#app').inert = $('#hoja').inert = false; P = null; if (vista === 'partidas') pinta(); else location.replace('#inicio'); return; }
  if (a === 'ronda') { P = datos.partidas.find(p => p.id === x); if (P.empezo) return preguntaRonda(); quienEmpieza(); return $('#panel .x').focus(); }
  if (a === 'empieza') { P.turno = +x; P.empezo = true; guarda(); pintaTabla(); return preguntaRonda(); }
  if (a === 'sefue') { if (ed) { ponQuien(+x); ed.tocada = true; ed.sel = sinPuntos() ?? P.jugadores.findIndex((_, j) => j !== ed.r.seFue); panelRonda(); return $('#panel .ok').focus({ preventScroll: true }); } return anota(P.enJuego, +x); }
  if (a === 'hizo') { cierra(); return tiembla(+x); }
  if (a === 'juega') {
    const luego = trasElegir; trasElegir = null; ponEnJuego(+x); cierra();
    if (luego === 'compras') abreCompras(); else { enMesa(`[data-r="${x}"]`)?.focus({ preventScroll: true }); empiezaMesa(); }
    return;
  }
  if (a === 'compras') { compraDe = ed.i; if (ed.tocada && !P.rondas[ed.i].lista) P.rondas[ed.i] = ed.r; ed = null; compras(); return $('#panel .x').focus(); }
  if (!ed) return;
  if (a === 'vacia') return vaciaRonda();
  if (a === 'otrofue') { quienSeFue(); return $('#panel .x').focus(); }
  const { r } = ed, s = ed.sel;
  ed.error = '';
  if (a !== 'j' && a !== 'ok') ed.tocada = true;
  if (a === 'j') ed.sel = +x;
  if (a === 'd') { const v = +`${r.base[s] ?? ''}${x}`; if (v <= 995) r.base[s] = v || null; }
  if (a === 'borra') r.base[s] = Math.floor((r.base[s] ?? 0) / 10) || null;
  if (a === 'nobajo') r.noBajo = !r.noBajo;
  if (a === 'quita') r.terremoto = false;
  if (a === 'ok' && avanza()) return guardaRonda();
  panelRonda();
  ($(`#panel [data-a="${b.dataset.a}"]`) ?? $('#panel .ok')).focus({ preventScroll: true });
};
// Por si se anotó en la fila equivocada
function vaciaRonda() {
  const n = P.jugadores.length, t = P.rondas[ed.i].turno;
  if ((t + 1) % n === P.turno) P.turno = t;
  P.rondas[ed.i] = { ...rondaVacia(n), compras: P.rondas[ed.i].compras }; // las fichas gastadas se conservan
  P.cambio = Date.now(); ed.tocada = false; guarda(); cierra();
}
function guardaRonda() {
  const { i, r } = ed, nuevaRonda = !P.rondas[i].lista;
  r.lista = true; P.rondas[i] = r; if (P.enJuego === i) P.enJuego = null; P.cambio = Date.now();
  if (nuevaRonda) P.turno = (r.turno + 1) % P.jugadores.length;
  guarda(); cierra();
  if (!nuevaRonda || !fin(P)) return;
  if (!acabada(P)) return muestra(hasGanado); // la otra mesa sigue jugando
  addEventListener('hashchange', () => muestra(hasGanado), { once: true }); // cambiar de pantalla cierra los pop-ups
  ve(`final-${P.id}`);
}
document.addEventListener('keydown', e => {
  if ($('#panel').hidden) return;
  if (e.key === 'Escape') cierra();
  else if (ed && /^\d$/.test(e.key)) $(`#panel [data-a="d:${e.key}"]`)?.click();
  else if (ed && e.key === 'Backspace') $('#panel [data-a=borra]')?.click();
  else if (e.key === 'Tab') {
    const b = [...$('#panel').querySelectorAll('button')], u = b.length - 1, k = b.indexOf(document.activeElement);
    if (e.shiftKey && k <= 0) { e.preventDefault(); b[u].focus(); } else if (!e.shiftKey && k === u) { e.preventDefault(); b[0].focus(); }
  }
});
$('#velo').onclick = cierra;
$('#menu').onclick = () => muestra(menu);
$('#mesas').onclick = e => {
  const f = e.target.closest('button'); if (!f) return;
  P = datos.partidas.find(p => p.id === f.closest('.mesa').dataset.id);
  if (f.matches('.siguiente')) return siguienteRonda();
  if (f.matches('.sismo')) { if (!document.body.classList.contains('temblor')) muestra(quienTerremoto); return; }
  if (f.matches('.fichas')) return abreCompras();
  if (f.matches('.finalizar')) return finaliza();
  anota(+f.dataset.r); // ronda ya jugada: corregir
};

/* ---------- Terremoto ---------- */
// Se baja entero al abrir: iPad pide los audios por trozos y así también suena sin internet
const trueno = new Audio();
fetch('terremoto.m4a').then(r => r.ok ? r.blob() : Promise.reject()).then(b => { trueno.src = URL.createObjectURL(new Blob([b], { type: 'audio/mp4' })); trueno.load(); }).catch(() => {});

function tiembla(quien) {
  const p = P;
  if (trueno.src) { trueno.currentTime = 0; trueno.play().catch(() => {}); }
  $('#aviso').textContent = '¡Terremoto!'; $('#app').inert = true;
  document.body.classList.add('temblor'); navigator.vibrate?.([120, 40, 200, 40, 300, 60, 150]);
  setTimeout(() => {
    document.body.classList.remove('temblor'); $('#aviso').textContent = ''; $('#app').inert = false;
    if (P !== p || vista !== 'tabla') return;
    anota(P.enJuego, quien, true);
  }, 2800);
}

estilo(datos.estilo); pinta();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
