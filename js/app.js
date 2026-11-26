/* OBRA CONTROL — interfaz (JavaScript puro) */
(function () {
  'use strict';
  const C = OC.core, D = OC.db;
  const APP_VERSION = '1.1.0';
  const S = { obras: [], jornadas: [], pagos: [], tarifas: [], bitacora: [], persistente: false, ultimoRespaldo: null };
  const UI = { asis: { modo: 'dia', fecha: C.hoyISO() }, fin: { tab: 'resumen' }, bitFiltro: '', obraTab: 'resumen' };
  let urlsActivas = [];
  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
  const vista = () => $('#vista');

  // ---------------- Utilidades ----------------
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nl = s => esc(s).replace(/\n/g, '<br>');
  const obraPorId = id => S.obras.find(o => o.id === id);
  const nombreObra = id => (obraPorId(id) || {}).nombre || '(obra eliminada)';
  const colorObra = id => (obraPorId(id) || {}).color || '#22d3ee';
  const tagObra = id => `<span class="obra-tag" style="--oc:${esc(colorObra(id))}"><i></i>${esc(nombreObra(id))}</span>`;
  const mismoConjunto = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
  const jornadaDe = fecha => S.jornadas.find(j => j.fecha === fecha && !j.anulada);
  const PALETA = ['#f5b301', '#a78bfa', '#22d3ee', '#34d399', '#fb923c', '#f472b6', '#60a5fa', '#facc15'];

  function toast(msg, tipo = 'ok', ms = 3200) {
    const t = document.createElement('div'); t.className = 'toast ' + tipo; t.textContent = msg;
    $('#toasts').appendChild(t); setTimeout(() => t.remove(), ms);
  }
  function hace(iso) {
    const d = new Date(iso), seg = (Date.now() - d) / 1000;
    if (seg < 60) return 'recién';
    if (seg < 3600) return 'hace ' + Math.floor(seg / 60) + ' min';
    if (seg < 86400) return 'hace ' + Math.floor(seg / 3600) + ' h';
    return C.fechaCorta(C.hoyISO(d)) + ' ' + C.horaActual(d);
  }
  function fechaHora(iso) { const d = new Date(iso); return C.fechaCorta(C.hoyISO(d)) + ' ' + C.horaActual(d); }
  function descargar(contenido, nombre, tipo) {
    const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
  }
  function urlObjeto(blob) { const u = URL.createObjectURL(blob); urlsActivas.push(u); return u; }
  function liberarURLs() { urlsActivas.forEach(u => URL.revokeObjectURL(u)); urlsActivas = []; }

  async function recargar() {
    const [obras, jornadas, pagos, tarifas, bitacora, resp] = await Promise.all([
      D.getAll('obras'), D.getAll('jornadas'), D.getAll('pagos'), D.getAll('tarifas'), D.getAll('bitacora'), D.get('meta', 'ultimoRespaldo')]);
    S.obras = obras.sort((a, b) => (a.estado === 'cerrada') - (b.estado === 'cerrada') || a.nombre.localeCompare(b.nombre));
    S.jornadas = jornadas.sort((a, b) => b.fecha.localeCompare(a.fecha));
    S.pagos = pagos.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado));
    S.tarifas = tarifas.sort((a, b) => a.desde.localeCompare(b.desde));
    S.bitacora = bitacora.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creada.localeCompare(a.creada));
    S.ultimoRespaldo = resp ? resp.valor : null;
  }

  // ---------------- Iconos ----------------
  const sv = (p, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${extra}>${p}</svg>`;
  const ic = {
    inicio: sv('<circle cx="12" cy="12" r="8"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>'),
    asistencia: sv('<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18M8.5 15.5l2.2 2.2 4.8-4.8"/>'),
    bitacora: sv('<path d="M5 3.5h10l4 4V20.5H5z"/><path d="M14.5 3.5V8H19"/><circle cx="12" cy="14" r="3"/><path d="M8.5 11h1"/>'),
    finanzas: sv('<path d="M3 20.5h18"/><path d="M6 17V11M10.5 17V7M15 17v-4M19.5 17V5"/>'),
    obras: sv('<path d="M3 21h18M5 21V10l7-5 7 5v11"/><path d="M9.5 21v-5.5h5V21M12 5V2.5"/>'),
    informes: sv('<path d="M6 2.5h9l4 4v15H6z"/><path d="M14.5 2.5V7H19M9 17v-3M12 17v-6M15 17v-4"/>'),
    respaldo: sv('<ellipse cx="12" cy="5.5" rx="7.5" ry="3"/><path d="M4.5 5.5v13c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-13M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3"/>'),
    mas: sv('<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>'),
    plus: sv('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.6"'),
    camara: sv('<path d="M3 8.5A2 2 0 0 1 5 6.5h2.2l1.6-2.5h6.4l1.6 2.5H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.6"/>'),
    entrada: sv('<circle cx="12" cy="12" r="9"/><path d="M10 8.5l4.5 3.5-4.5 3.5z" fill="currentColor"/>'),
    salida: sv('<circle cx="12" cy="12" r="9"/><rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor"/>'),
    pago: sv('<rect x="2.5" y="6" width="19" height="13" rx="2.5"/><circle cx="12" cy="12.5" r="2.8"/><path d="M6 9.5h.01M18 15.5h.01"/>'),
    regla: sv('<path d="M3 16.5L16.5 3l4.5 4.5L7.5 21z"/><path d="M7 12.5l2 2M10 9.5l2 2M13 6.5l2 2"/>'),
    martillo: sv('<path d="M14 6l4 4M4 20l9-9"/><path d="M12.5 4.5l3-1.5 5.5 5.5-1.5 3z"/>'),
    alerta: sv('<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.5h.01"/>'),
    pendiente: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'),
    check: sv('<path d="M4.5 12.5l5 5 10-11"/>'),
    lista: sv('<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'),
    foto: sv('<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5L5 20"/>'),
    vacio: sv('<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18" stroke-dasharray="2 3"/>'),
    sistema: sv('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'),
    tarifa: sv('<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>'),
  };
  const NAV_LAT = [['Operación', ['inicio', 'asistencia', 'bitacora']], ['Gestión', ['obras', 'finanzas', 'informes']], ['Sistema', ['respaldo']]];
  const NOMBRES = { inicio: 'Panel', asistencia: 'Asistencia', obras: 'Obras', bitacora: 'Bitácora', finanzas: 'Finanzas', informes: 'Informes', respaldo: 'Respaldo', mas: 'Más' };
  function pintarNav(ruta) {
    const activa = { obra: 'obras', entrada: 'bitacora' }[ruta] || ruta;
    const g = C.saldoGlobal(S.jornadas, S.pagos);
    $('#nav-lateral').innerHTML = NAV_LAT.map(([grupo, rs]) => `<div class="side-grupo">${grupo}</div>` + rs.map(r =>
      `<a href="#/${r}" class="${r === activa ? 'activo' : ''}">${ic[r]}<span>${NOMBRES[r]}</span>${r === 'finanzas' && g.pendiente ? `<span class="badge">${C.clp(g.pendiente)}</span>` : ''}</a>`).join('')).join('');
    const enCurso = (() => { const j = jornadaDe(C.hoyISO()); return j && !j.salida; })();
    const it = r => `<a href="#/${r}" class="${r === activa || (r === 'inicio' && activa === 'mas' && false) ? 'activo' : ''}">${ic[r]}<span>${NOMBRES[r]}</span></a>`;
    $('#nav-inferior').innerHTML = it('inicio') + it('asistencia') + `<button class="fab ${enCurso ? 'en-curso' : ''}" id="fab" type="button" aria-label="Acciones rápidas">${ic.plus}</button>` + it('bitacora') + it('finanzas');
    $('#fab').onclick = abrirHoja;
  }

  // ---------------- Gráficos y motivos visuales (solo presentación) ----------------
  function semilla(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h >>>= 0) % 10000) / 10000; }; }
  // Curvas de nivel únicas por obra (como un plano topográfico)
  function contornos(seed, color = '#36d6f0', fondo = true) {
    const r = semilla(seed), cx = 150 + r() * 90, cy = 85 + r() * 60, fa = r() * 6.28, fb = r() * 6.28, a1 = .13 + r() * .1, a2 = .05 + r() * .06;
    let p = '';
    for (let k = 1; k <= 12; k++) {
      const R = k * 15; let d = '';
      for (let i = 0; i <= 64; i++) {
        const t = i / 64 * Math.PI * 2, rr = R * (1 + a1 * Math.sin(3 * t + fa + k * .2) + a2 * Math.sin(5 * t + fb - k * .1));
        d += (i ? 'L' : 'M') + (cx + rr * Math.cos(t)).toFixed(1) + ' ' + (cy + rr * .72 * Math.sin(t)).toFixed(1);
      }
      const mayor = k % 4 === 0;
      p += `<path d="${d}Z" fill="none" stroke="${color}" stroke-opacity="${mayor ? .6 : .24}" stroke-width="${mayor ? 1.4 : .8}"/>`;
    }
    const grid = fondo ? `<rect width="320" height="200" fill="#0b1117"/><path d="${Array.from({ length: 11 }, (_, i) => `M${i * 32} 0V200`).join('')}${Array.from({ length: 7 }, (_, i) => `M0 ${i * 32}H320`).join('')}" stroke="#ffffff" stroke-opacity=".04"/>` : '';
    return `<svg class="contornos" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${grid}${p}<path d="M${(cx - 9).toFixed(1)} ${cy.toFixed(1)}h18M${cx.toFixed(1)} ${(cy - 9).toFixed(1)}v18" stroke="#f7b32b" stroke-width="1.4"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3" fill="none" stroke="#f7b32b" stroke-width="1.2"/></svg>`;
  }
  function anillo(pct, size = 56, color = '#f7b32b', etiqueta) {
    const h = size / 2, r = h - 5, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, Number(pct) || 0));
    const txt = etiqueta != null ? etiqueta : (pct == null ? '—' : Math.round(p) + '%');
    return `<svg class="anillo" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(txt)}"><circle cx="${h}" cy="${h}" r="${r}" fill="rgba(8,11,15,.72)" stroke="rgba(255,255,255,.1)" stroke-width="5"/>
      <circle cx="${h}" cy="${h}" r="${r}" fill="none" style="stroke:${color}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(c * p / 100).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 ${h} ${h})"/>
      <text x="${h}" y="${h}" text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-weight="700" font-size="${(size * .23).toFixed(1)}" fill="#e8eef5">${esc(txt)}</text></svg>`;
  }
  function donut(partes, size, centro, sub) {
    const h = size / 2, r = h - 9, c = 2 * Math.PI * r, total = partes.reduce((s, p) => s + p.v, 0) || 1;
    let off = 0;
    const arcos = partes.filter(p => p.v > 0).map(p => { const l = c * p.v / total; const a = `<circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="${p.c}" stroke-width="12" stroke-dasharray="${l.toFixed(2)} ${(c - l).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 ${h} ${h})"/>`; off += l; return a; }).join('');
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(centro)} ${esc(sub || '')}"><circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="12"/>${arcos}
      <text x="${h}" y="${h - 2}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" font-size="${size * .2}" fill="#e8eef5">${esc(centro)}</text>${sub ? `<text x="${h}" y="${h + size * .15}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="${size * .1}" fill="#6a7c90">${esc(sub)}</text>` : ''}</svg>`;
  }
  const kMil = v => v >= 1e6 ? (v / 1e6).toFixed(1).replace('.0', '') + 'M' : v >= 1000 ? Math.round(v / 1000) + 'k' : String(Math.round(v));
  function techoBonito(v) { if (v <= 0) return 1; const e = Math.pow(10, Math.floor(Math.log10(v))); return [1, 2, 2.5, 5, 10].map(m => m * e).find(x => x >= v); }
  // Barras agrupadas: datos [{lbl, valores:[..]}], colores [..]
  function graficoBarras(datos, colores, fmt = kMil) {
    if (!datos.some(d => d.valores.some(v => v > 0))) return '<div class="grafico-vacio">Sin movimientos en el período</div>';
    const W = 340, H = 160, L = 34, B = 20, T = 10, R = 6, n = datos.length, k = colores.length;
    const max = techoBonito(Math.max(0, ...datos.flatMap(d => d.valores)));
    const gw = (W - L - R) / n, bw = Math.min(16, (gw - 8) / k), y = v => T + (H - T - B) * (1 - v / max);
    let g = '';
    [0, .5, 1].forEach(f => { g += `<line class="${f ? 'guia' : 'eje'}" x1="${L}" x2="${W - R}" y1="${y(max * f)}" y2="${y(max * f)}"/><text x="${L - 5}" y="${y(max * f) + 3}" text-anchor="end">${fmt(max * f)}</text>`; });
    datos.forEach((d, i) => {
      const x0 = L + gw * i + (gw - bw * k - 2 * (k - 1)) / 2;
      d.valores.forEach((v, j) => { const hh = Math.max(v > 0 ? 2 : 0, (H - T - B) * v / max); g += `<rect x="${(x0 + j * (bw + 2)).toFixed(1)}" y="${(H - B - hh).toFixed(1)}" width="${bw.toFixed(1)}" height="${hh.toFixed(1)}" rx="2.5" fill="${colores[j]}"${d.actual ? '' : ' fill-opacity=".85"'}><title>${esc(d.lbl)}: ${esc(C.clp(v))}</title></rect>`; });
      g += `<text x="${(L + gw * i + gw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle"${d.actual ? ' style="fill:#f7b32b"' : ''}>${esc(d.lbl)}</text>`;
    });
    return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras">${g}</svg>`;
  }
  // Curvas acumuladas (escalonadas)
  function graficoAcumulado(series) {
    const W = 340, H = 170, L = 38, B = 20, T = 10, R = 8;
    const fechas = [...new Set(series.flatMap(s => s.puntos.map(p => p[0])))].sort();
    if (fechas.length < 1) return '';
    const ini = C.parseISO(fechas[0]).getTime(), fin = Math.max(C.parseISO(fechas[fechas.length - 1]).getTime(), ini + 86400000 * 6);
    const max = techoBonito(Math.max(1, ...series.map(s => s.puntos.length ? s.puntos[s.puntos.length - 1][1] : 0)));
    const x = f => L + (W - L - R) * (C.parseISO(f).getTime() - ini) / (fin - ini), y = v => T + (H - T - B) * (1 - v / max);
    let g = '';
    [0, .5, 1].forEach(f => { g += `<line class="${f ? 'guia' : 'eje'}" x1="${L}" x2="${W - R}" y1="${y(max * f)}" y2="${y(max * f)}"/><text x="${L - 5}" y="${y(max * f) + 3}" text-anchor="end">${kMil(max * f)}</text>`; });
    g += `<text x="${L}" y="${H - 5}">${C.fechaCorta(fechas[0]).slice(0, 5)}</text><text x="${W - R}" y="${H - 5}" text-anchor="end">${C.fechaCorta(C.hoyISO(new Date(fin))).slice(0, 5)}</text>`;
    series.forEach(s => {
      if (!s.puntos.length) return;
      let d = `M${x(s.puntos[0][0]).toFixed(1)} ${y(0)}`, prev = 0;
      s.puntos.forEach(([f, v]) => { d += `L${x(f).toFixed(1)} ${y(prev).toFixed(1)}L${x(f).toFixed(1)} ${y(v).toFixed(1)}`; prev = v; });
      d += `L${(W - R)} ${y(prev).toFixed(1)}`;
      g += `<path d="${d}L${W - R} ${y(0)}Z" fill="${s.color}" fill-opacity=".09"/><path d="${d}" fill="none" stroke="${s.color}" stroke-width="2"/><circle cx="${W - R}" cy="${y(prev).toFixed(1)}" r="3.5" fill="${s.color}"/>`;
    });
    return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Curva acumulada">${g}</svg>`;
  }
  function sparkline(vals, color = '#36d6f0') {
    const max = Math.max(1, ...vals), n = vals.length;
    const pts = vals.map((v, i) => `${(i / (n - 1) * 62 + 1).toFixed(1)},${(24 - v / max * 21).toFixed(1)}`).join(' ');
    return `<svg class="spark" viewBox="0 0 64 26" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="${pts.split(' ').pop().split(',')[0]}" cy="${pts.split(' ').pop().split(',')[1]}" r="2.2" fill="${color}"/></svg>`;
  }
  function semanasRecientes(n = 8) {
    const base = C.inicioSemana(C.hoyISO()), out = [];
    for (let i = n - 1; i >= 0; i--) { const d = C.sumarDias(base, -7 * i); out.push({ desde: d, actual: i === 0, ...C.resumenFinanciero(S.jornadas, S.pagos, d, C.sumarDias(d, 6)) }); }
    return out;
  }
  const etqSemana = d => d.slice(8) + '/' + d.slice(5, 7);
  const DIAS3 = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'], MES3 = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
  const fechaInstr = f => { const d = C.parseISO(f); return DIAS3[d.getDay()] + ' ' + String(d.getDate()).padStart(2, '0') + ' ' + MES3[d.getMonth()] + ' ' + d.getFullYear(); };
  async function portadaObra(o) {
    const b = S.bitacora.find(x => x.obraId === o.id && (x.fotoIds || []).length);
    if (!b) return null;
    const f = await D.get('fotos', b.fotoIds[b.fotoIds.length - 1]);
    return f ? urlObjeto(f.blob) : null;
  }
  function vacio(txt, accion = '') { return `<div class="vacio">${ic.vacio}${txt}${accion ? `<div class="mt">${accion}</div>` : ''}</div>`; }

  // ---------------- Hoja de acciones rápidas ----------------
  function abrirHoja() {
    const hoy = C.hoyISO(), j = jornadaDe(hoy);
    const prim = !j ? `<button class="prim" data-h="entrada">${ic.entrada}<div><b>Marcar entrada</b><small>${C.horaActual()} · seleccionar obras</small></div></button>`
      : !j.salida ? `<button class="prim salida" data-h="salida">${ic.salida}<div><b>Marcar salida</b><small>Entrada ${esc(j.entrada || '--:--')} · ${j.obraIds.map(id => esc(nombreObra(id))).join(' + ')}</small></div></button>`
      : `<button class="prim" data-h="ver">${ic.check}<div><b>Jornada cerrada</b><small>${esc(j.entrada)} → ${esc(j.salida)} · ${C.clp(j.tarifa)}</small></div></button>`;
    $('#hoja-grid').innerHTML = prim +
      `<label style="--hc:var(--laser)">${ic.camara}<b>Foto de terreno</b><small>Abre la cámara y crea bitácora</small><input type="file" accept="image/*" capture="environment" id="hoja-foto"></label>
       <button data-h="bitacora" style="--hc:var(--violet)">${ic.bitacora}<b>Bitácora</b><small>Nuevo registro de terreno</small></button>
       ${j ? `<button data-h="agregar">${ic.obras}<b>Otra obra</b><small>Agregar obra visitada hoy</small></button>` : `<button data-h="completa">${ic.asistencia}<b>Jornada</b><small>Registro completo de un día</small></button>`}
       <button data-h="pago" style="--hc:var(--ok)">${ic.pago}<b>Pago</b><small>Registrar pago o abono</small></button>`;
    $('#hoja-capa').hidden = false;
    $$('#hoja-grid [data-h]').forEach(b => b.onclick = () => {
      cerrarHoja(); const a = b.dataset.h;
      if (a === 'bitacora') location.hash = '#/entrada/nueva';
      else if (a === 'pago') formPago(null);
      else accionHoy(a);
    });
    $('#hoja-foto').onchange = e => { const fs = [...e.target.files]; cerrarHoja(); if (!fs.length) return; UI.fotosPendientes = fs; if (location.hash === '#/entrada/nueva') render(); else location.hash = '#/entrada/nueva'; };
  }
  function cerrarHoja() { $('#hoja-capa').hidden = true; }

  // ---------------- Modal ----------------
  const modal = {
    abrir(titulo, html, alMontar) {
      $('#modal-titulo').textContent = titulo; $('#modal-cuerpo').innerHTML = html; $('#modal-capa').hidden = false;
      document.body.style.overflow = 'hidden';
      if (alMontar) alMontar($('#modal-cuerpo'));
      const f = $('#modal-cuerpo input:not([type=hidden]):not([type=checkbox]), #modal-cuerpo textarea'); if (f && window.innerWidth > 700) f.focus();
    },
    cerrar() { $('#modal-capa').hidden = true; $('#modal-cuerpo').innerHTML = ''; document.body.style.overflow = ''; if (modal._onClose) { const f = modal._onClose; modal._onClose = null; f(); } }
  };
  function confirmar(titulo, mensaje, { textoOk = 'Confirmar', peligro = false, pedirMotivo = false, etiquetaMotivo = 'Motivo' } = {}) {
    return new Promise(resolve => {
      let resuelto = false;
      modal._onClose = () => { if (!resuelto) resolve(null); };
      modal.abrir(titulo, `<div class="form"><p style="margin:0">${mensaje}</p>
        ${pedirMotivo ? `<div class="campo"><label for="cf-motivo">${esc(etiquetaMotivo)}</label><input id="cf-motivo" required></div>` : ''}
        <div id="cf-err"></div>
        <div class="acciones der"><button class="btn" data-x="no">Cancelar</button><button class="btn ${peligro ? 'btn-peligro' : 'btn-primario'}" data-x="si">${esc(textoOk)}</button></div></div>`, raiz => {
        raiz.querySelector('[data-x=no]').onclick = () => modal.cerrar();
        raiz.querySelector('[data-x=si]').onclick = () => {
          const motivo = pedirMotivo ? raiz.querySelector('#cf-motivo').value.trim() : true;
          if (pedirMotivo && !motivo) { raiz.querySelector('#cf-err').innerHTML = '<div class="error-form">Indique el motivo</div>'; return; }
          resuelto = true; modal._onClose = null; modal.cerrar(); resolve(motivo);
        };
      });
    });
  }
  function mostrarErrores(cont, errores) { cont.innerHTML = errores.length ? `<div class="error-form">${errores.map(esc).join('<br>')}</div>` : ''; if (errores.length) cont.scrollIntoView({ block: 'nearest' }); }

  // ---------------- Router ----------------
  const RUTAS = {};
  const TITULOS = { inicio: 'Estación', asistencia: 'Asistencia', obras: 'Obras', obra: 'Obra', bitacora: 'Bitácora', entrada: 'Bitácora', finanzas: 'Finanzas', informes: 'Informes', respaldo: 'Respaldo', mas: 'Módulos' };
  const SUBT = { asistencia: 'Control horario', obras: 'Proyectos', obra: 'Ficha de obra', bitacora: 'Registro de terreno', entrada: 'Registro de terreno', finanzas: 'Remuneraciones', informes: 'Exportación', respaldo: 'Datos y sistema', mas: 'Todos los módulos' };
  async function render() {
    const partes = (location.hash || '#/inicio').replace(/^#\/?/, '').split('/');
    const ruta = RUTAS[partes[0]] ? partes[0] : 'inicio';
    liberarURLs();
    if (UI.reloj) { clearInterval(UI.reloj); UI.reloj = null; }
    cerrarHoja();
    pintarNav(ruta);
    $('#titulo-vista').textContent = TITULOS[ruta] || 'OBRA CONTROL';
    $('#subtitulo-vista').textContent = ruta === 'inicio' ? fechaInstr(C.hoyISO()) : 'Obra Control · ' + (SUBT[ruta] || '');
    window.scrollTo(0, 0);
    try { await RUTAS[ruta](partes.slice(1)); }
    catch (e) { console.error(e); vista().innerHTML = `<div class="error-form">Error al mostrar la vista: ${esc(e.message)}</div>`; }
  }
  async function refrescar() { await recargar(); await render(); }

  // =====================================================================
  // DASHBOARD
  // =====================================================================
  RUTAS.inicio = async () => {
    const hoy = C.hoyISO(), mes = C.mesDe(hoy);
    const rMes = C.resumenFinanciero(S.jornadas, S.pagos, C.inicioMes(mes), C.finMes(mes));
    const activas = S.obras.filter(o => o.estado === 'activa');
    const acts = await D.ultimasActividades(8);
    const sem = semanasRecientes(8);
    const hayDatos = S.jornadas.length + S.pagos.length + S.bitacora.length > 0;
    const diasSinResp = S.ultimoRespaldo ? Math.floor((Date.now() - new Date(S.ultimoRespaldo)) / 86400000) : null;
    const avisoResp = hayDatos && (diasSinResp === null || diasSinResp >= 7)
      ? `<div class="aviso" style="grid-column:1/-1">${ic.respaldo}<span>${diasSinResp === null ? 'Aún no has respaldado tus datos.' : 'Último respaldo hace ' + diasSinResp + ' días.'}</span><a href="#/respaldo">Respaldar</a></div>` : '';
    const tarjetas = await Promise.all(activas.map(async o => obraCard(o, statsObra(o), await portadaObra(o))));
    vista().innerHTML = `<div class="dash">
      ${avisoResp}
      <section class="d-hero">${tarjetaHoy(hoy)}</section>
      <section class="d-saldo">${tarjetaSaldo(true)}</section>
      <section class="d-kpi"><div class="grid-kpi">
        <a class="kpi" href="#/asistencia" style="--c:var(--laser)"><div class="etq">Jornadas del mes</div><div class="val">${rMes.jornadas}</div><div class="sub" style="padding-right:66px">${C.formatoHoras(rMes.horas)} en terreno</div>${sparkline(sem.map(s => s.jornadas))}</a>
        <a class="kpi" href="#/finanzas" style="--c:var(--amber)"><div class="etq">Devengado del mes</div><div class="val">${C.clp(rMes.devengado)}</div><div class="sub">${esc(C.nombreMes(mes))}</div></a>
        <a class="kpi" href="#/finanzas" style="--c:var(--ok)"><div class="etq">Recibido del mes</div><div class="val">${C.clp(rMes.recibido)}</div><div class="sub">${S.pagos.filter(p => !p.anulado && C.mesDe(p.fecha) === mes).length} pagos</div></a>
        <a class="kpi" href="#/obras" style="--c:var(--violet)"><div class="etq">Obras activas</div><div class="val">${activas.length}</div><div class="sub">${activas.map(o => esc(o.codigo || o.nombre)).join(' · ') || '—'}</div></a>
      </div></section>
      <section class="d-chart panel"><div class="seccion-cab"><h2 class="rotulo">Producción semanal</h2></div>
        ${graficoBarras(sem.map(s => ({ lbl: etqSemana(s.desde), valores: [s.devengado, s.recibido], actual: s.actual })), ['#f7b32b', '#46d98a'])}
        <div class="g-leyenda"><span><i class="leyenda-c" style="background:#f7b32b"></i>Devengado</span><span><i class="leyenda-c" style="background:#46d98a"></i>Recibido</span><span class="muted">Últimas 8 semanas (lun–dom)</span></div></section>
      <section class="d-cal panel">${calendarioMes(mes, true)}</section>
      <section class="d-obras"><div class="seccion-cab"><h2 class="rotulo">Obras activas</h2><a class="btn btn-sm" href="#/obras">Ver todas</a></div>
        ${tarjetas.length ? `<div class="carril">${tarjetas.join('')}</div>` : vacio('No hay obras activas.')}</section>
      <section class="d-act panel"><div class="seccion-cab"><h2 class="rotulo">Registro de actividad</h2></div>
        <div class="timeline">${acts.length ? acts.map(a => `<div class="actividad" style="--tc:${colorAct(a.tipo)}"><div class="ic">${iconoAct(a.tipo)}</div><div class="t">${esc(a.texto)}<div class="cuando">${hace(a.ts)}</div></div></div>`).join('') : '<div class="muted">Sin actividad todavía.</div>'}</div></section>
    </div>`;
    montarHoy(); montarCalendario(true); iniciarReloj();
  };
  function iconoAct(t) { return { jornada: ic.asistencia, pago: ic.pago, bitacora: ic.bitacora, obra: ic.obras, sistema: ic.sistema, respaldo: ic.respaldo, tarifa: ic.tarifa }[t] || ic.sistema; }
  function colorAct(t) { return { jornada: 'var(--laser)', pago: 'var(--ok)', bitacora: 'var(--violet)', obra: 'var(--amber)', tarifa: 'var(--amber)' }[t] || 'var(--txt2)'; }
  function iniciarReloj() {
    const el = $('#reloj'); if (!el) return;
    const tic = () => { const d = new Date(); el.innerHTML = C.horaActual(d) + '<span>:' + String(d.getSeconds()).padStart(2, '0') + '</span>'; };
    tic(); UI.reloj = setInterval(tic, 1000);
  }
  function tarjetaSaldo(enlace) {
    const g = C.saldoGlobal(S.jornadas, S.pagos), cobrado = Math.min(g.recibido, g.devengado);
    const pct = g.devengado ? Math.round(cobrado / g.devengado * 100) : 0;
    const asig = C.asignarPagos(S.jornadas, S.pagos).porJornada, porPagar = Object.values(asig).filter(a => a.estado !== 'pagada').length;
    const tag = enlace ? 'a' : 'div';
    return `<${tag} class="saldo ${g.pendiente ? '' : 'aldia'}" ${enlace ? 'href="#/finanzas"' : ''}><div>
      <div class="etq">${g.aFavor ? 'Saldo a favor' : 'Pendiente de pago'}</div>
      <div class="grande ${g.pendiente ? 'err' : 'ok'}">${C.clp(g.aFavor || g.pendiente)}</div>
      <div class="filas"><div><span><i class="leyenda-c" style="background:#f7b32b"></i>Devengado total</span><b>${C.clp(g.devengado)}</b></div>
        <div><span><i class="leyenda-c" style="background:#46d98a"></i>Recibido total</span><b>${C.clp(g.recibido)}</b></div>
        <div><span><i class="leyenda-c" style="background:#ff6b6b"></i>Jornadas por pagar</span><b>${porPagar}</b></div></div></div>
      ${donut([{ v: cobrado, c: '#46d98a' }, { v: g.pendiente, c: '#ff6b6b' }], 104, pct + '%', 'cobrado')}</${tag}>`;
  }

  function tarjetaHoy(hoy) {
    const j = jornadaDe(hoy), tv = C.tarifaVigente(S.tarifas, hoy) || {};
    const fondo = contornos('estacion-' + hoy, j && !j.salida ? '#46d98a' : '#f7b32b', false);
    const cab = (anilloHtml) => `<div class="est-cab"><div><div class="est-fecha">Hoy · ${fechaInstr(hoy)}</div><div class="est-reloj" id="reloj">${C.horaActual()}</div></div>${anilloHtml || ''}</div>`;
    if (hoy < C.FECHA_INICIO) return `<div class="hoy-card estacion">${fondo}${cab()}<div class="est-estado off"><i></i>El historial comienza el ${C.fechaCorta(C.FECHA_INICIO)}</div></div>`;
    if (!j) return `<div class="hoy-card estacion">${fondo}${cab()}
      <div class="est-estado off"><i></i>Sin jornada registrada</div>
      <div class="est-lecturas"><div><small>Entrada</small><b>--:--</b></div><div><small>P. Alto</small><b class="amb">${kMil(tv.puenteAlto || 0)}</b></div><div><small>General</small><b class="amb">${kMil(tv.general || 0)}</b></div></div>
      <div class="acciones"><button class="btn btn-primario" data-hoy="entrada">${ic.entrada}Marcar entrada</button><button class="btn" data-hoy="completa">Jornada completa</button></div></div>`;
    let min = null;
    if (j.horas != null) min = j.horas * 60;
    else if (j.entrada) { const a = C.aMinutos(j.entrada), n = C.aMinutos(C.horaActual()); min = n >= a ? n - a : n + 1440 - a; }
    const ring = anillo(min != null ? min / 540 * 100 : 0, 76, j.salida ? '#36d6f0' : '#46d98a', min != null ? (min / 60).toFixed(1) + 'h' : '—');
    return `<div class="hoy-card estacion ${j.salida ? '' : 'curso'}">${fondo}${cab(`<div class="est-anillo">${ring}</div>`)}
      <div class="est-estado ${j.salida ? 'fin' : 'on'}"><i></i>${j.salida ? 'Jornada cerrada' : 'Jornada en curso'}</div>
      <div class="est-obras">${j.obraIds.map(tagObra).join('')}</div>
      <div class="est-lecturas"><div><small>Entrada</small><b>${esc(j.entrada || '--:--')}</b></div><div><small>Salida</small><b>${esc(j.salida || '--:--')}</b></div><div><small>Tarifa</small><b class="amb">${kMil(j.tarifa)}</b></div></div>
      <div class="acciones">${!j.salida ? `<button class="btn btn-ok" data-hoy="salida">${ic.salida}Marcar salida</button>` : ''}
        <button class="btn" data-hoy="agregar">+ Obra visitada</button><button class="btn" data-hoy="ver">Ver / corregir</button></div></div>`;
  }
  // Acciones del día (misma lógica que v1.0: entrada, salida, agregar obra, ver, completa)
  async function accionHoy(acc) {
    const hoy = C.hoyISO(), j = jornadaDe(hoy);
    if (acc === 'entrada') formJornada(null, { fecha: hoy, entrada: C.horaActual(), rapido: true });
    if (acc === 'completa') formJornada(null, { fecha: hoy });
    if (acc === 'ver' && j) detalleJornada(j.id);
    if (acc === 'agregar' && j) formAgregarObra(j);
    if (acc === 'salida' && j) {
      await guardarJornada({ ...j, salida: C.horaActual() }, j, 'Registro de hora de salida', true);
      toast('Salida registrada a las ' + C.horaActual()); refrescar();
    }
  }
  function montarHoy() { $$('[data-hoy]').forEach(b => b.onclick = () => accionHoy(b.dataset.hoy)); }
  function formAgregarObra(j) {
    const disp = S.obras.filter(o => o.estado !== 'cerrada' && !j.obraIds.includes(o.id));
    if (!disp.length) return toast('No hay más obras activas para agregar', 'warn');
    modal.abrir('Agregar obra visitada hoy', `<div class="form"><div class="selector-obras">${disp.map(o => `<label class="sel-obra"><input type="checkbox" value="${o.id}"><span class="n">${esc(o.nombre)}</span><small>${esc(o.comuna)}</small></label>`).join('')}</div>
      <div class="nota">Se mantiene una sola jornada en el día. Si se combina Puente Alto con otra obra la tarifa pasa a la tarifa general.</div><div id="ao-err"></div>
      <div class="acciones der"><button class="btn" data-c>Cancelar</button><button class="btn btn-primario" data-g>Agregar</button></div></div>`, raiz => {
      raiz.querySelector('[data-c]').onclick = () => modal.cerrar();
      raiz.querySelector('[data-g]').onclick = async () => {
        const nuevas = $$('input:checked', raiz).map(i => i.value);
        if (!nuevas.length) return mostrarErrores($('#ao-err', raiz), ['Seleccione una obra']);
        try {
          await guardarJornada({ ...j, obraIds: [...j.obraIds, ...nuevas] }, j, 'Obra agregada: ' + nuevas.map(nombreObra).join(', '), true);
          modal.cerrar(); toast('Obra agregada a la jornada'); refrescar();
        } catch (e) { mostrarErrores($('#ao-err', raiz), [e.message]); }
      };
    });
  }

  // ---------------- Calendario ----------------
  function calendarioMes(ym, navegable) {
    const primero = C.parseISO(C.inicioMes(ym)), dias = C.parseISO(C.finMes(ym)).getDate();
    const off = (primero.getDay() + 6) % 7, hoy = C.hoyISO();
    const r = C.resumenFinanciero(S.jornadas, S.pagos, C.inicioMes(ym), C.finMes(ym));
    let h = `<div class="cal-cab">${navegable ? `<button class="btn btn-sm" data-cal="-1" aria-label="Mes anterior">‹</button>` : ''}
      <div class="lbl" ${navegable ? 'style="text-align:center"' : ''}><b>${esc(C.nombreMes(ym))}</b><small>${r.jornadas} jornada${r.jornadas === 1 ? '' : 's'} · ${C.clp(r.devengado)}</small></div>
      ${navegable ? `<button class="btn btn-sm" data-cal="1" aria-label="Mes siguiente">›</button>` : ''}</div><div class="cal" data-ym="${ym}">`;
    h += ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'].map(d => `<div class="dn">${d}</div>`).join('');
    for (let i = 0; i < off; i++) h += '<div class="d fuera"></div>';
    for (let d = 1; d <= dias; d++) {
      const f = ym + '-' + String(d).padStart(2, '0'), j = jornadaDe(f), dow = (off + d - 1) % 7;
      const cls = ['d', f === hoy ? 'hoy' : '', j ? 'trab' : '', j && j.tarifaTipo === 'puenteAlto' ? 'pa' : '', dow >= 5 ? 'finde' : '', f < C.FECHA_INICIO ? 'pre' : ''].join(' ');
      h += `<button class="${cls}" data-dia="${f}" ${f < C.FECHA_INICIO ? 'disabled' : ''} title="${esc(C.fechaLarga(f))}${j ? ' · ' + esc(j.obraIds.map(nombreObra).join(' + ')) + ' · ' + C.clp(j.tarifa) : ''}">
        <span class="n">${d}</span>${j ? `<span class="pt">${kMil(j.tarifa)}</span><span class="rayas">${j.obraIds.map(id => `<i style="--oc:${esc(colorObra(id))}"></i>`).join('')}</span>` : ''}</button>`;
    }
    h += `</div><div class="leyenda">${S.obras.filter(o => o.estado !== 'cerrada').map(o => `<span style="--lc:${esc(o.color || '#36d6f0')}">${esc(o.codigo || o.nombre)}</span>`).join('')}<span style="--lc:var(--laser)">Hoy</span></div>`;
    return h;
  }
  function montarCalendario(enInicio) {
    $$('[data-dia]').forEach(b => b.onclick = () => {
      const f = b.dataset.dia, j = jornadaDe(f);
      if (j) detalleJornada(j.id); else formJornada(null, { fecha: f });
    });
    $$('[data-cal]').forEach(b => b.onclick = () => {
      const ym = $('.cal').dataset.ym, d = C.parseISO(ym + '-01'); d.setMonth(d.getMonth() + Number(b.dataset.cal));
      const nuevo = C.mesDe(C.hoyISO(d));
      if (enInicio) { $('.cal').closest('.panel').innerHTML = calendarioMes(nuevo, true); montarCalendario(true); }
      else { UI.asis.fecha = nuevo + '-01'; render(); }
    });
  }

  // =====================================================================
  // ASISTENCIA
  // =====================================================================
  RUTAS.asistencia = async () => {
    const st = UI.asis;
    let cuerpo = '', etiqueta = '', subEtq = '', desde, hasta;
    if (st.modo === 'dia') { desde = hasta = st.fecha; etiqueta = fechaInstr(st.fecha); subEtq = st.fecha === C.hoyISO() ? 'HOY' : ''; }
    if (st.modo === 'semana') { desde = C.inicioSemana(st.fecha); hasta = C.finSemana(st.fecha); etiqueta = 'Semana ' + etqSemana(desde) + ' – ' + etqSemana(hasta); subEtq = 'LUNES A DOMINGO'; }
    if (st.modo === 'mes') { const ym = C.mesDe(st.fecha); desde = C.inicioMes(ym); hasta = C.finMes(ym); etiqueta = C.nombreMes(ym); subEtq = 'MES COMPLETO'; }
    const r = C.resumenFinanciero(S.jornadas, S.pagos, desde, hasta);
    const js = S.jornadas.filter(j => !j.anulada && j.fecha >= desde && j.fecha <= hasta);
    const anuladas = S.jornadas.filter(j => j.anulada && j.fecha >= desde && j.fecha <= hasta);
    const escala = `<div class="escala"><span>06</span><span>09</span><span>12</span><span>15</span><span>18</span><span>21</span></div>`;

    if (st.modo === 'dia') {
      const j = jornadaDe(st.fecha);
      cuerpo = j ? `<div class="lista">${itemJornada(j)}</div>` : vacio('Sin jornada registrada este día.', `<button class="btn btn-primario" data-nueva="${st.fecha}" ${st.fecha < C.FECHA_INICIO ? 'disabled' : ''}>+ Registrar jornada</button>`);
    } else if (st.modo === 'semana') {
      let filas = '';
      for (let i = 0; i < 7; i++) {
        const f = C.sumarDias(desde, i), j = jornadaDe(f);
        filas += j ? itemJornada(j) : `<button class="item dia-vacio" data-nueva="${f}" ${f < C.FECHA_INICIO ? 'disabled' : ''}>${bloqueFecha(f)}<div class="cuerpo"><div class="tit muted">Sin registro</div><div class="meta">${f < C.FECHA_INICIO ? 'Antes del inicio del historial' : 'Toque para registrar'}</div></div></button>`;
      }
      cuerpo = `<div class="lista">${filas}</div>`;
    } else {
      cuerpo = `<div class="panel mb">${calendarioMes(C.mesDe(st.fecha), false)}</div>` +
        (js.length ? `<div class="lista">${js.map(itemJornada).join('')}</div>` : vacio('Sin jornadas en este mes.'));
    }
    vista().innerHTML = `
      <div class="seccion-cab"><div class="tabs flex1">${['dia', 'semana', 'mes'].map(m => `<button data-modo="${m}" class="${st.modo === m ? 'activo' : ''}">${{ dia: 'Día', semana: 'Semana', mes: 'Mes' }[m]}</button>`).join('')}</div>
        <button class="btn btn-primario" data-nueva="">+ Jornada</button></div>
      <div class="navperiodo"><button class="btn btn-sm" data-mov="-1" aria-label="Anterior">‹</button><div class="lbl"><b>${esc(etiqueta)}</b><small>${esc(subEtq)}</small></div><button class="btn btn-sm" data-mov="1" aria-label="Siguiente">›</button>
        ${st.modo === 'dia' ? `<input type="date" class="ctrl" style="width:auto;min-height:36px;padding:6px 8px" id="asis-fecha" value="${st.fecha}" min="${C.FECHA_INICIO}" aria-label="Elegir fecha">` : `<button class="btn btn-sm" data-mov="0">Hoy</button>`}</div>
      <div class="resumen-periodo"><div><small>Jornadas</small><b>${r.jornadas}</b></div><div><small>Horas</small><b>${C.formatoHoras(r.horas)}</b></div><div><small>Valorizado</small><b class="warn">${C.clp(r.devengado)}</b></div></div>
      ${st.modo !== 'mes' ? escala : ''}
      ${cuerpo}
      ${anuladas.length ? `<details class="mt"><summary class="muted pequeno">Registros anulados en el período (${anuladas.length})</summary><div class="lista mt">${anuladas.map(itemJornada).join('')}</div></details>` : ''}`;
    $$('[data-modo]').forEach(b => b.onclick = () => { st.modo = b.dataset.modo; render(); });
    $$('[data-mov]').forEach(b => b.onclick = () => {
      const n = Number(b.dataset.mov);
      if (n === 0) st.fecha = C.hoyISO();
      else if (st.modo === 'dia') st.fecha = C.sumarDias(st.fecha, n);
      else if (st.modo === 'semana') st.fecha = C.sumarDias(st.fecha, 7 * n);
      else { const d = C.parseISO(C.mesDe(st.fecha) + '-01'); d.setMonth(d.getMonth() + n); st.fecha = C.hoyISO(d); }
      render();
    });
    const inp = $('#asis-fecha'); if (inp) inp.onchange = () => { if (inp.value) { st.fecha = inp.value; render(); } };
    $$('[data-nueva]').forEach(b => b.onclick = () => formJornada(null, { fecha: b.dataset.nueva || (st.modo === 'dia' ? st.fecha : C.hoyISO()) }));
    $$('[data-jornada]').forEach(b => b.onclick = () => detalleJornada(b.dataset.jornada));
    montarCalendario(false);
  };
  function bloqueFecha(f) { const d = C.parseISO(f), finde = d.getDay() === 0 || d.getDay() === 6; return `<div class="fecha-bloque ${finde ? 'finde' : ''}"><b>${d.getDate()}</b><small>${C.diaSemanaCorto(f)}</small></div>`; }
  // Barra horaria sobre escala 06:00–21:00
  function franja(j) {
    if (!j.entrada) return '';
    const E = 360, RANGO = 900, a = C.aMinutos(j.entrada);
    let b = j.salida ? C.aMinutos(j.salida) : (j.fecha === C.hoyISO() ? C.aMinutos(C.horaActual()) : a + 30);
    if (b < a) b += 1440;
    const izq = Math.max(0, Math.min(100, (a - E) / RANGO * 100)), der = Math.max(0, Math.min(100, (b - E) / RANGO * 100));
    const ancho = Math.max(2, der - izq);
    return `<div class="franja" aria-hidden="true"><i class="${j.salida ? '' : 'abierta'}" style="left:${izq.toFixed(1)}%;width:${ancho.toFixed(1)}%"></i>${ancho > 22 ? `<span style="left:${(izq + 1).toFixed(1)}%">${esc(j.entrada)}–${esc(j.salida || '…')}</span>` : ''}</div>`;
  }
  const reglaCorta = j => ({ 'Exclusivo Puente Alto': 'Solo P. Alto', 'Puente Alto + otra obra': 'P. Alto + otra', 'Otra obra': 'General' }[j.regla] || j.regla);
  function itemJornada(j) {
    return `<button class="item" data-jornada="${j.id}" ${j.anulada ? 'style="opacity:.5"' : ''}>${bloqueFecha(j.fecha)}
      <div class="cuerpo"><div class="tit">${j.obraIds.map(tagObra).join('')}${j.anulada ? '<span class="chip err">Anulada</span>' : ''}${(j.historial || []).some(h => h.tipo === 'correccion') ? '<span class="chip info">Corregida</span>' : ''}</div>
      <div class="meta mono">${esc(j.entrada || '--:--')} → ${esc(j.salida || '--:--')} · ${j.horas != null ? C.formatoHoras(j.horas) : 'en curso'}${j.observaciones ? ' · ' + esc(j.observaciones.slice(0, 50)) : ''}</div>${franja(j)}</div>
      <div class="der"><div class="monto">${C.clp(j.tarifa)}</div><span class="chip ${j.tarifaTipo === 'puenteAlto' ? 'info' : 'warn'}">${esc(reglaCorta(j))}</span></div></button>`;
  }
  function formJornada(original, pre = {}) {
    const j = original || { fecha: pre.fecha || C.hoyISO(), obraIds: [], entrada: pre.entrada || '', salida: '', colacion: 0, observaciones: '' };
    const obrasSel = S.obras.filter(o => o.estado !== 'cerrada' || j.obraIds.includes(o.id));
    modal.abrir(original ? 'Corregir jornada' : (pre.rapido ? 'Marcar entrada' : 'Registrar jornada'), `
      <form class="form" id="f-jornada" novalidate>
        <div class="campo"><label for="j-fecha">Fecha</label><input type="date" id="j-fecha" value="${j.fecha}" min="${C.FECHA_INICIO}" required></div>
        <div><span class="etiqueta">Obras visitadas (una o varias)</span><div class="selector-obras">${obrasSel.map(o => `<label class="sel-obra"><input type="checkbox" name="obra" value="${o.id}" ${j.obraIds.includes(o.id) ? 'checked' : ''}><span class="n">${esc(o.nombre)}</span><small>${o.tipoTarifa === 'puenteAlto' ? 'Tarifa P. Alto' : 'Tarifa general'}</small></label>`).join('')}</div></div>
        <div class="fila3"><div class="campo"><label for="j-ent">Entrada</label><input type="time" id="j-ent" value="${esc(j.entrada)}"></div>
          <div class="campo"><label for="j-sal">Salida</label><input type="time" id="j-sal" value="${esc(j.salida)}"></div>
          <div class="campo"><label for="j-col">Colación (min)</label><input type="number" id="j-col" min="0" max="240" step="5" inputmode="numeric" value="${Number(j.colacion) || 0}"></div></div>
        <div class="campo"><label for="j-obs">Observaciones</label><textarea id="j-obs" placeholder="Ej: lluvia, traslado entre obras, horas extra…">${esc(j.observaciones)}</textarea></div>
        <div class="calculo" id="j-calc"></div>
        ${original ? `<div class="campo"><label for="j-motivo">Motivo de la corrección *</label><input id="j-motivo" placeholder="Se guarda en el historial de cambios"></div>` : ''}
        <div id="j-err"></div>
        <div class="acciones der"><button type="button" class="btn" data-c>Cancelar</button><button type="submit" class="btn btn-primario">${original ? 'Guardar corrección' : 'Guardar jornada'}</button></div>
      </form>`, raiz => {
      const f = $('#f-jornada', raiz);
      const leer = () => ({ ...(original || {}), fecha: $('#j-fecha', f).value, obraIds: $$('input[name=obra]:checked', f).map(i => i.value),
        entrada: $('#j-ent', f).value, salida: $('#j-sal', f).value, colacion: Number($('#j-col', f).value) || 0, observaciones: $('#j-obs', f).value.trim() });
      const calc = () => {
        const d = leer(), box = $('#j-calc', f);
        const h = d.entrada && d.salida ? C.calcularHoras(d.entrada, d.salida, d.colacion) : null;
        if (!d.obraIds.length) { box.innerHTML = '<span class="muted">Seleccione obras para calcular la tarifa</span>'; return; }
        try {
          const t = tarifaPara(d, original);
          box.innerHTML = `<div><div class="pequeno txt2">${esc(t.regla)}${t.congelada ? ' · tarifa congelada' : ''}</div><div class="pequeno muted">${h != null ? 'Horas: ' + C.formatoHoras(h) : 'Horas: pendiente de salida'}</div></div><div class="monto">${C.clp(t.monto)}</div>`;
        } catch (e) { box.innerHTML = `<span class="err">${esc(e.message)}</span>`; }
      };
      f.addEventListener('input', calc); f.addEventListener('change', calc); calc();
      $('[data-c]', f).onclick = () => modal.cerrar();
      f.onsubmit = async ev => {
        ev.preventDefault();
        const d = leer();
        const errores = C.validarJornada(d, S.jornadas, original && original.id);
        let motivo = null;
        if (original) { motivo = $('#j-motivo', f).value.trim(); if (!motivo) errores.push('Indique el motivo de la corrección'); }
        if (errores.length) return mostrarErrores($('#j-err', f), errores);
        try {
          await guardarJornada(d, original, motivo);
          modal.cerrar(); toast(original ? 'Jornada corregida (historial guardado)' : 'Jornada registrada'); refrescar();
        } catch (e) { mostrarErrores($('#j-err', f), [e.message]); }
      };
    });
  }
  // Mantiene la tarifa congelada si no cambian fecha ni obras; si cambian, usa la tarifa vigente a ESA fecha (no la actual).
  function tarifaPara(d, original) {
    if (original && original.fecha === d.fecha && mismoConjunto(original.obraIds, d.obraIds))
      return { monto: original.tarifa, regla: original.regla, tarifaId: original.tarifaId, tarifaTipo: original.tarifaTipo, congelada: true };
    const obras = d.obraIds.map(obraPorId).filter(Boolean);
    const t = C.calcularTarifa(obras, S.tarifas, d.fecha);
    return { ...t, tarifaTipo: obras.every(o => o.tipoTarifa === 'puenteAlto') ? 'puenteAlto' : 'general' };
  }
  async function guardarJornada(d, original, motivo, automatico) {
    const errores = C.validarJornada(d, S.jornadas, original && original.id);
    if (errores.length) throw new Error(errores.join('. '));
    const t = tarifaPara(d, original);
    const ahora = new Date().toISOString();
    const reg = {
      id: original ? original.id : C.uid('jor'), fecha: d.fecha, obraIds: d.obraIds,
      obrasNombres: d.obraIds.map(nombreObra), entrada: d.entrada || '', salida: d.salida || '', colacion: Number(d.colacion) || 0,
      horas: d.entrada && d.salida ? C.calcularHoras(d.entrada, d.salida, d.colacion) : null,
      observaciones: d.observaciones || '', tarifa: t.monto, regla: t.regla, tarifaId: t.tarifaId, tarifaTipo: t.tarifaTipo,
      anulada: original ? !!original.anulada : false, creada: original ? original.creada : ahora, actualizada: ahora,
      historial: original ? [...(original.historial || [])] : [{ ts: ahora, tipo: 'creacion', motivo: 'Registro inicial' }]
    };
    if (original) {
      const cambios = C.diferencias({ ...original, obras: original.obraIds.map(nombreObra).join(', ') }, { ...reg, obras: reg.obrasNombres.join(', ') },
        { fecha: 'Fecha', obras: 'Obras', entrada: 'Entrada', salida: 'Salida', colacion: 'Colación', observaciones: 'Observaciones', tarifa: 'Tarifa' });
      if (!cambios.length) return original;
      const { historial, ...previo } = original;
      reg.historial.push({ ts: ahora, tipo: automatico ? 'actualizacion' : 'correccion', motivo, cambios, anterior: previo });
    }
    await D.put('jornadas', reg);
    await D.registrarActividad('jornada', original
      ? (automatico ? motivo : 'Jornada ' + C.fechaCorta(reg.fecha) + ' corregida: ' + motivo) + ' (' + C.clp(reg.tarifa) + ')'
      : 'Jornada ' + C.fechaCorta(reg.fecha) + ' registrada · ' + reg.obrasNombres.join(' + ') + ' · ' + C.clp(reg.tarifa), reg.id);
    return reg;
  }
  function detalleJornada(id) {
    const j = S.jornadas.find(x => x.id === id); if (!j) return;
    const bits = S.bitacora.filter(b => b.fecha === j.fecha);
    modal.abrir('Jornada ' + C.fechaCorta(j.fecha), `
      <div class="flex wrap mb">${j.obraIds.map(tagObra).join('')}${j.anulada ? '<span class="chip err">Anulada</span>' : ''}</div>
      <dl class="kv"><dt>Fecha</dt><dd>${esc(C.fechaLarga(j.fecha))}</dd>
        <dt>Horario</dt><dd class="mono">${esc(j.entrada || '--:--')} → ${esc(j.salida || '--:--')}${j.colacion ? ' (−' + j.colacion + ' min colación)' : ''}</dd>
        <dt>Horas</dt><dd class="mono">${j.horas != null ? C.formatoHoras(j.horas) : 'Pendiente'}</dd>
        <dt>Tarifa</dt><dd><b class="mono warn">${C.clp(j.tarifa)}</b> <span class="muted pequeno">· ${esc(j.regla)} · ${esc(j.tarifaId)}</span></dd>
        ${j.observaciones ? `<dt>Obs.</dt><dd>${nl(j.observaciones)}</dd>` : ''}
        ${j.anulada ? `<dt>Anulación</dt><dd class="err">${esc(j.anuladaMotivo || '')}</dd>` : ''}
        ${bits.length ? `<dt>Bitácora</dt><dd>${bits.map(b => `<a href="#/entrada/${b.id}" data-cerrar>${esc(nombreObra(b.obraId))}</a>`).join(' · ')}</dd>` : ''}</dl>
      <hr class="sep"><h3 class="etiqueta">Historial de cambios</h3>
      <div class="historial">${(j.historial || []).slice().reverse().map(h => `<div class="h"><div class="cuando">${fechaHora(h.ts)} · ${esc({ creacion: 'Creación', correccion: 'Corrección', actualizacion: 'Actualización', anulacion: 'Anulación', restauracion: 'Restauración' }[h.tipo] || h.tipo)}</div>
        <div>${esc(h.motivo || '')}</div>${h.cambios && h.cambios.length ? `<ul>${h.cambios.map(c => `<li>${esc(c.campo)}: <s>${esc(c.campo === 'Tarifa' ? C.clp(c.antes) : c.antes) || '∅'}</s> → ${esc(c.campo === 'Tarifa' ? C.clp(c.despues) : c.despues) || '∅'}</li>`).join('')}</ul>` : ''}</div>`).join('')}</div>
      <div class="acciones der mt">${j.anulada ? '<button class="btn" data-a="restaurar">Restaurar</button>' : '<button class="btn btn-peligro" data-a="anular">Anular</button><button class="btn" data-a="bit">+ Bitácora</button><button class="btn btn-primario" data-a="editar">Corregir</button>'}</div>`, raiz => {
      $$('[data-cerrar]', raiz).forEach(a => a.addEventListener('click', () => modal.cerrar()));
      $$('[data-a]', raiz).forEach(b => b.onclick = async () => {
        const a = b.dataset.a;
        if (a === 'editar') { modal.cerrar(); formJornada(j); }
        if (a === 'bit') { modal.cerrar(); location.hash = '#/entrada/nueva?fecha=' + j.fecha + '&obra=' + j.obraIds[0]; }
        if (a === 'anular') {
          modal.cerrar();
          const motivo = await confirmar('Anular jornada', `La jornada del ${C.fechaCorta(j.fecha)} (${C.clp(j.tarifa)}) dejará de sumar en los totales. El registro y su historial se conservan.`, { textoOk: 'Anular', peligro: true, pedirMotivo: true, etiquetaMotivo: 'Motivo de la anulación' });
          if (!motivo) return;
          const ahora = new Date().toISOString();
          await D.put('jornadas', { ...j, anulada: true, anuladaMotivo: motivo, actualizada: ahora, historial: [...(j.historial || []), { ts: ahora, tipo: 'anulacion', motivo }] });
          await D.registrarActividad('jornada', 'Jornada ' + C.fechaCorta(j.fecha) + ' anulada: ' + motivo, j.id);
          toast('Jornada anulada', 'warn'); refrescar();
        }
        if (a === 'restaurar') {
          if (jornadaDe(j.fecha)) return toast('Ya existe otra jornada activa ese día', 'err');
          const ahora = new Date().toISOString();
          await D.put('jornadas', { ...j, anulada: false, anuladaMotivo: '', actualizada: ahora, historial: [...(j.historial || []), { ts: ahora, tipo: 'restauracion', motivo: 'Jornada restaurada' }] });
          await D.registrarActividad('jornada', 'Jornada ' + C.fechaCorta(j.fecha) + ' restaurada', j.id);
          modal.cerrar(); toast('Jornada restaurada'); refrescar();
        }
      });
    });
  }

  // =====================================================================
  // OBRAS
  // =====================================================================
  function statsObra(o) {
    const visitas = S.jornadas.filter(j => !j.anulada && j.obraIds.includes(o.id));
    const bits = S.bitacora.filter(b => b.obraId === o.id);
    const partidas = o.partidas || [];
    const avance = partidas.length ? Math.round(partidas.reduce((s, p) => s + (Number(p.avance) || 0), 0) / partidas.length) : null;
    const pendAbiertos = bits.filter(b => b.pendientes && !b.pendienteResuelto).length;
    const fotos = bits.reduce((s, b) => s + (b.fotoIds || []).length, 0);
    return { visitas, bits, partidas, avance, pendAbiertos, fotos, ultima: visitas[0] ? visitas[0].fecha : null };
  }
  const chipEstado = e => `<span class="chip ${{ activa: 'ok', pausada: 'warn', cerrada: 'mut' }[e] || ''}">${esc(e)}</span>`;
  const codigoObra = o => esc(o.codigo || o.nombre.slice(0, 2));
  function obraCard(o, s, url) {
    const col = esc(o.color || '#36d6f0');
    return `<a class="obra-card ${o.estado === 'cerrada' ? 'cerrada' : ''}" href="#/obra/${o.id}" style="--oc:${col}">
      <div class="portada">${url ? `<img src="${url}" alt="Foto de terreno de ${esc(o.nombre)}" loading="lazy">` : contornos(o.id, o.color || '#36d6f0')}
        <span class="estado-esq">${chipEstado(o.estado)}</span>${s.fotos ? `<span class="foto-tag chip">${s.fotos} foto${s.fotos > 1 ? 's' : ''}</span>` : ''}
        <span class="codigo">${codigoObra(o)}</span><span class="anillo-esq">${anillo(s.avance, 50, o.color || '#f7b32b')}</span></div>
      <div class="obra-info"><h3>${esc(o.nombre)}</h3><p>${esc(o.descripcion || '')}</p><p class="muted pequeno">${esc(o.comuna || '')} · ${o.tipoTarifa === 'puenteAlto' ? 'Tarifa P. Alto' : 'Tarifa general'}${s.ultima ? ' · última visita ' + C.fechaCorta(s.ultima).slice(0, 5) : ''}</p>
        <div class="obra-stats"><div><b>${s.visitas.length}</b><small>Visitas</small></div><div><b>${s.bits.length}</b><small>Bitácoras</small></div><div><b class="${s.pendAbiertos ? 'warn' : ''}">${s.pendAbiertos}</b><small>Pendientes</small></div></div></div></a>`;
  }
  RUTAS.obras = async () => {
    const act = S.obras.filter(o => o.estado !== 'cerrada').length;
    const tarjetas = await Promise.all(S.obras.map(async o => obraCard(o, statsObra(o), await portadaObra(o))));
    vista().innerHTML = `<div class="seccion-cab"><h2 class="rotulo">${act} activas · ${S.obras.length} total</h2><button class="btn btn-primario" data-nueva-obra>+ Nueva obra</button></div>
      <div class="carril" style="grid-auto-flow:row;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));grid-auto-columns:auto;overflow:visible;margin:0;padding:0">${tarjetas.join('')}</div>`;
    $('[data-nueva-obra]').onclick = () => formObra(null);
  };
  function formObra(o) {
    const x = o || { nombre: '', codigo: '', descripcion: '', direccion: '', comuna: '', responsable: '', tipoTarifa: 'general', estado: 'activa', color: PALETA[S.obras.length % PALETA.length], fechaInicio: C.hoyISO(), observaciones: '' };
    modal.abrir(o ? 'Editar obra' : 'Nueva obra', `<form class="form" id="f-obra" novalidate>
      <div class="fila"><div class="campo"><label for="o-nom">Nombre *</label><input id="o-nom" value="${esc(x.nombre)}" required></div><div class="campo"><label for="o-cod">Código</label><input id="o-cod" maxlength="6" value="${esc(x.codigo)}" placeholder="Ej: SM"></div></div>
      <div class="campo"><label for="o-desc">Descripción</label><input id="o-desc" value="${esc(x.descripcion)}"></div>
      <div class="fila"><div class="campo"><label for="o-dir">Dirección</label><input id="o-dir" value="${esc(x.direccion)}"></div><div class="campo"><label for="o-com">Comuna</label><input id="o-com" value="${esc(x.comuna)}"></div></div>
      <div class="fila"><div class="campo"><label for="o-resp">Responsable</label><input id="o-resp" value="${esc(x.responsable)}" placeholder="Jefe de obra / ITO"></div><div class="campo"><label for="o-ini">Fecha inicio</label><input type="date" id="o-ini" value="${esc(x.fechaInicio || '')}"></div></div>
      <div class="fila"><div class="campo"><label for="o-tar">Tipo de tarifa</label><select id="o-tar"><option value="general" ${x.tipoTarifa === 'general' ? 'selected' : ''}>General (${C.clp((C.tarifaVigente(S.tarifas, C.hoyISO()) || {}).general)})</option><option value="puenteAlto" ${x.tipoTarifa === 'puenteAlto' ? 'selected' : ''}>Puente Alto (${C.clp((C.tarifaVigente(S.tarifas, C.hoyISO()) || {}).puenteAlto)})</option></select></div>
        <div class="campo"><label for="o-est">Estado</label><select id="o-est">${['activa', 'pausada', 'cerrada'].map(e => `<option ${x.estado === e ? 'selected' : ''}>${e}</option>`).join('')}</select></div></div>
      <div class="campo"><label for="o-col">Color identificador</label><input type="color" id="o-col" value="${esc(x.color)}" style="min-height:44px;padding:4px"></div>
      <div class="campo"><label for="o-obs">Observaciones generales</label><textarea id="o-obs">${esc(x.observaciones)}</textarea></div>
      ${o ? '<div class="nota">Cambiar el tipo de tarifa no modifica jornadas ya registradas: cada jornada conserva la tarifa con que se guardó.</div>' : ''}
      <div id="o-err"></div><div class="acciones der"><button type="button" class="btn" data-c>Cancelar</button><button class="btn btn-primario" type="submit">Guardar</button></div></form>`, raiz => {
      const f = $('#f-obra', raiz); $('[data-c]', f).onclick = () => modal.cerrar();
      f.onsubmit = async ev => {
        ev.preventDefault();
        const nombre = $('#o-nom', f).value.trim().toUpperCase();
        if (!nombre) return mostrarErrores($('#o-err', f), ['El nombre es obligatorio']);
        if (S.obras.some(y => y.nombre === nombre && (!o || y.id !== o.id))) return mostrarErrores($('#o-err', f), ['Ya existe una obra con ese nombre']);
        const ahora = new Date().toISOString(), estado = $('#o-est', f).value;
        const reg = { ...(o || { id: C.uid('obra'), partidas: [], avances: [], creada: ahora, fechaCierre: null }),
          nombre, codigo: $('#o-cod', f).value.trim().toUpperCase(), descripcion: $('#o-desc', f).value.trim(), direccion: $('#o-dir', f).value.trim(),
          comuna: $('#o-com', f).value.trim(), responsable: $('#o-resp', f).value.trim(), fechaInicio: $('#o-ini', f).value, tipoTarifa: $('#o-tar', f).value,
          estado, color: $('#o-col', f).value, observaciones: $('#o-obs', f).value.trim(), actualizada: ahora };
        if (estado === 'cerrada' && !reg.fechaCierre) reg.fechaCierre = C.hoyISO();
        if (estado !== 'cerrada') reg.fechaCierre = null;
        await D.put('obras', reg);
        await D.registrarActividad('obra', (o ? 'Obra editada: ' : 'Obra creada: ') + nombre, reg.id);
        modal.cerrar(); toast('Obra guardada'); await recargar();
        if (o) render(); else location.hash = '#/obra/' + reg.id;
      };
    });
  }

  RUTAS.obra = async ([id]) => {
    const o = obraPorId(id);
    if (!o) { vista().innerHTML = vacio('Obra no encontrada. <a href="#/obras">Volver</a>'); return; }
    $('#titulo-vista').textContent = o.nombre;
    const s = statsObra(o), tab = UI.obraTab, col = o.color || '#36d6f0';
    const devengado = s.visitas.reduce((a, j) => a + j.tarifa, 0);
    const portada = await portadaObra(o);
    let cont = '', fotosObra = [];
    if (tab === 'resumen') {
      const pend = s.bits.filter(b => b.pendientes && !b.pendienteResuelto);
      cont = `<div class="grid-kpi g3 mb">
          <div class="kpi" style="--c:var(--laser)"><div class="etq">Visitas</div><div class="val">${s.visitas.length}</div><div class="sub">Última: ${s.ultima ? C.fechaCorta(s.ultima) : '—'}</div></div>
          <div class="kpi" style="--c:var(--ok)"><div class="etq">Avance partidas</div><div class="val">${s.avance != null ? s.avance + '%' : '—'}</div><div class="sub">${s.partidas.filter(p => p.estado === 'ejecutada').length}/${s.partidas.length} ejecutadas</div></div>
          <div class="kpi" style="--c:var(--amber)"><div class="etq">Jornadas valorizadas</div><div class="val">${C.clp(devengado)}</div><div class="sub">Incluye días compartidos</div></div></div>
        <div class="ficha"><div class="ancho"><small>Descripción</small>${esc(o.descripcion || '—')}</div><div class="ancho"><small>Dirección</small>${esc(o.direccion || '—')}${o.comuna ? ', ' + esc(o.comuna) : ''}</div>
          <div><small>Responsable</small>${esc(o.responsable || '—')}</div><div><small>Tarifa</small>${o.tipoTarifa === 'puenteAlto' ? 'Puente Alto' : 'General'}</div>
          <div><small>Inicio</small><span class="mono">${C.fechaCorta(o.fechaInicio) || '—'}</span></div><div><small>${o.fechaCierre ? 'Cierre' : 'Estado'}</small>${o.fechaCierre ? `<span class="mono">${C.fechaCorta(o.fechaCierre)}</span>` : esc(o.estado)}</div>
          ${o.observaciones ? `<div class="ancho"><small>Observaciones</small>${nl(o.observaciones)}</div>` : ''}</div>
        ${pend.length ? `<div class="seccion-cab mt"><h3 class="rotulo">Pendientes abiertos (${pend.length})</h3></div><div class="lista">${pend.map(b => `<a class="item" href="#/entrada/${b.id}">${bloqueFecha(b.fecha)}<div class="cuerpo"><div class="meta" style="color:var(--txt)">${esc(b.pendientes)}</div></div><span class="chip warn">Pendiente</span></a>`).join('')}</div>` : ''}`;
    } else if (tab === 'partidas') {
      const grupos = { 'en ejecución': [], pendiente: [], ejecutada: [] };
      s.partidas.forEach(p => (grupos[p.estado] || grupos.pendiente).push(p));
      cont = `<div class="acciones mb"><button class="btn btn-primario" data-partida="">+ Partida</button></div>` + (s.partidas.length ? Object.entries(grupos).filter(([, l]) => l.length).map(([k, l]) => `<div class="seccion-cab mt"><h3 class="rotulo">${esc(k)} · ${l.length}</h3></div><div class="lista">${l.map(p => `<button class="item partida" data-partida="${p.id}" style="display:block"><div class="flex"><div class="flex1"><div class="tit">${esc(p.nombre)}</div>
          <div class="meta">${p.cantidad ? `<span class="mono">${esc(p.cantidad)} ${esc(p.unidad || '')}</span>` : ''}${p.obs ? (p.cantidad ? ' · ' : '') + esc(p.obs) : ''}</div></div><span class="pct ${p.estado === 'ejecutada' ? 'ok' : ''}">${Number(p.avance) || 0}%</span></div>
          <div class="barra"><i style="width:${Number(p.avance) || 0}%"></i></div></button>`).join('')}</div>`).join('') : vacio('Sin partidas. Agrega las partidas de la obra para controlar su avance.'));
    } else if (tab === 'avances') {
      const avs = (o.avances || []).slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
      cont = `<div class="acciones mb"><button class="btn btn-primario" data-avance>+ Avance / observación</button></div>` + (avs.length ? `<div class="panel"><div class="historial">${avs.map(a => `<div class="h"><div class="cuando">${C.fechaCorta(a.fecha)}${a.porcentaje != null && a.porcentaje !== '' ? ' · avance ' + a.porcentaje + '%' : ''}</div><div>${nl(a.texto)}</div><button class="btn btn-sm mt" data-borrar-avance="${a.id}">Eliminar</button></div>`).join('')}</div></div>` : vacio('Sin avances registrados.'));
    } else if (tab === 'visitas') {
      cont = s.visitas.length ? `<div class="escala"><span>06</span><span>09</span><span>12</span><span>15</span><span>18</span><span>21</span></div><div class="lista">${s.visitas.map(itemJornada).join('')}</div>` : vacio('Sin visitas registradas.');
    } else if (tab === 'bitacora') {
      cont = `<div class="acciones mb"><a class="btn btn-primario" href="#/entrada/nueva?obra=${o.id}">+ Registro de bitácora</a></div>` + (s.bits.length ? (await Promise.all(s.bits.map(itemBitacora))).join('') : vacio('Sin registros de bitácora.'));
    } else if (tab === 'fotos') {
      fotosObra = (await Promise.all(s.bits.flatMap(b => (b.fotoIds || []).map(fid => D.get('fotos', fid))))).filter(Boolean);
      cont = fotosObra.length ? `<div class="fotos-grid grande">${fotosObra.map((f, i) => `<div class="foto"><img src="${urlObjeto(f.miniatura || f.blob)}" data-vf="${i}" alt="${esc(f.descripcion || 'Fotografía de terreno')}" loading="lazy"><div class="pie">${esc(f.descripcion || C.fechaCorta(f.fecha))}</div></div>`).join('')}</div>` : vacio('Sin fotografías. Se agregan desde la bitácora.');
    }
    vista().innerHTML = `<div class="obra-hero" style="--oc:${esc(col)}"><div class="fondo">${portada ? `<img src="${portada}" alt="">` : contornos(o.id, col)}</div>
        <a href="#/obras" class="btn btn-sm volver">‹ Obras</a>
        <div class="top-acc"><button class="btn btn-sm" data-editar-obra>Editar</button>${o.estado === 'cerrada' ? '<button class="btn btn-sm btn-ok" data-reabrir>Reabrir</button>' : '<button class="btn btn-sm btn-peligro" data-cerrar-obra>Cerrar obra</button>'}</div>
        <div class="cont"><div class="codigo">${codigoObra(o)}</div><div class="flex1"><div class="flex wrap" style="gap:6px;margin-bottom:6px">${chipEstado(o.estado)}<span class="chip">${o.tipoTarifa === 'puenteAlto' ? 'Tarifa P. Alto' : 'Tarifa general'}</span></div><h2>${esc(o.nombre)}</h2><p>${esc(o.descripcion || '')}</p></div>${anillo(s.avance, 64, col)}</div></div>
      <div class="tabs mb">${['resumen', 'partidas', 'avances', 'visitas', 'bitacora', 'fotos'].map(t => `<button data-tab="${t}" class="${tab === t ? 'activo' : ''}">${{ resumen: 'Resumen', partidas: 'Partidas', avances: 'Avances', visitas: 'Visitas · ' + s.visitas.length, bitacora: 'Bitácora · ' + s.bits.length, fotos: 'Fotos · ' + s.fotos }[t]}</button>`).join('')}</div>${cont}`;
    $$('[data-tab]').forEach(b => b.onclick = () => { UI.obraTab = b.dataset.tab; render(); });
    $('[data-editar-obra]').onclick = () => formObra(o);
    const cerrar = $('[data-cerrar-obra]'); if (cerrar) cerrar.onclick = async () => {
      const motivo = await confirmar('Cerrar obra', `La obra <b>${esc(o.nombre)}</b> quedará cerrada y no aparecerá para nuevas jornadas. Su historial se conserva.`, { textoOk: 'Cerrar obra', peligro: true, pedirMotivo: true, etiquetaMotivo: 'Observación de cierre' });
      if (!motivo) return;
      const hoy = C.hoyISO();
      await D.put('obras', { ...o, estado: 'cerrada', fechaCierre: hoy, avances: [...(o.avances || []), { id: C.uid('av'), fecha: hoy, texto: 'CIERRE DE OBRA: ' + motivo, creado: new Date().toISOString() }], actualizada: new Date().toISOString() });
      await D.registrarActividad('obra', 'Obra cerrada: ' + o.nombre, o.id); toast('Obra cerrada'); refrescar();
    };
    const reab = $('[data-reabrir]'); if (reab) reab.onclick = async () => {
      await D.put('obras', { ...o, estado: 'activa', fechaCierre: null, actualizada: new Date().toISOString() });
      await D.registrarActividad('obra', 'Obra reabierta: ' + o.nombre, o.id); toast('Obra reabierta'); refrescar();
    };
    $$('[data-partida]').forEach(b => b.onclick = () => formPartida(o, (o.partidas || []).find(p => p.id === b.dataset.partida)));
    const av = $('[data-avance]'); if (av) av.onclick = () => formAvance(o);
    $$('[data-borrar-avance]').forEach(b => b.onclick = async () => {
      if (!await confirmar('Eliminar avance', '¿Eliminar este registro de avance?', { textoOk: 'Eliminar', peligro: true })) return;
      await D.put('obras', { ...o, avances: o.avances.filter(a => a.id !== b.dataset.borrarAvance), actualizada: new Date().toISOString() }); refrescar();
    });
    $$('[data-jornada]').forEach(b => b.onclick = () => detalleJornada(b.dataset.jornada));
    $$('[data-vf]').forEach(im => im.onclick = () => verFoto(fotosObra[Number(im.dataset.vf)], fotosObra));
  };
  function formPartida(o, p) {
    const x = p || { nombre: '', unidad: '', cantidad: '', estado: 'pendiente', avance: 0, obs: '' };
    modal.abrir(p ? 'Editar partida' : 'Nueva partida', `<form class="form" id="f-par" novalidate>
      <div class="campo"><label for="p-nom">Partida *</label><input id="p-nom" value="${esc(x.nombre)}" placeholder="Ej: Replanteo de soleras"></div>
      <div class="fila"><div class="campo"><label for="p-can">Cantidad</label><input id="p-can" inputmode="decimal" value="${esc(x.cantidad)}"></div><div class="campo"><label for="p-uni">Unidad</label><input id="p-uni" value="${esc(x.unidad)}" placeholder="ml, m², un…"></div></div>
      <div class="fila"><div class="campo"><label for="p-est">Estado</label><select id="p-est">${['pendiente', 'en ejecución', 'ejecutada'].map(e => `<option ${x.estado === e ? 'selected' : ''}>${e}</option>`).join('')}</select></div>
        <div class="campo"><label for="p-av">Avance %</label><input type="number" id="p-av" min="0" max="100" inputmode="numeric" value="${Number(x.avance) || 0}"></div></div>
      <div class="campo"><label for="p-obs">Observaciones</label><textarea id="p-obs">${esc(x.obs)}</textarea></div><div id="p-err"></div>
      <div class="acciones der">${p ? '<button type="button" class="btn btn-peligro" data-del>Eliminar</button>' : ''}<button type="button" class="btn" data-c>Cancelar</button><button class="btn btn-primario" type="submit">Guardar</button></div></form>`, raiz => {
      const f = $('#f-par', raiz); $('[data-c]', f).onclick = () => modal.cerrar();
      $('#p-est', f).onchange = () => { if ($('#p-est', f).value === 'ejecutada') $('#p-av', f).value = 100; };
      const del = $('[data-del]', f); if (del) del.onclick = async () => {
        await D.put('obras', { ...o, partidas: o.partidas.filter(y => y.id !== p.id), actualizada: new Date().toISOString() }); modal.cerrar(); toast('Partida eliminada', 'warn'); refrescar();
      };
      f.onsubmit = async ev => {
        ev.preventDefault();
        const nombre = $('#p-nom', f).value.trim(); if (!nombre) return mostrarErrores($('#p-err', f), ['Indique el nombre de la partida']);
        let avance = Math.max(0, Math.min(100, Number($('#p-av', f).value) || 0)), estado = $('#p-est', f).value;
        if (avance === 100) estado = 'ejecutada'; else if (avance > 0 && estado === 'pendiente') estado = 'en ejecución';
        const reg = { ...(p || { id: C.uid('par') }), nombre, cantidad: $('#p-can', f).value.trim(), unidad: $('#p-uni', f).value.trim(), estado, avance, obs: $('#p-obs', f).value.trim(), actualizada: new Date().toISOString() };
        const partidas = p ? o.partidas.map(y => y.id === p.id ? reg : y) : [...(o.partidas || []), reg];
        await D.put('obras', { ...o, partidas, actualizada: new Date().toISOString() });
        await D.registrarActividad('obra', o.nombre + ': partida "' + nombre + '" ' + estado + ' (' + avance + '%)', o.id);
        modal.cerrar(); toast('Partida guardada'); refrescar();
      };
    });
  }
  function formAvance(o) {
    modal.abrir('Avance / observación · ' + o.nombre, `<form class="form" id="f-av" novalidate>
      <div class="fila"><div class="campo"><label for="a-f">Fecha</label><input type="date" id="a-f" value="${C.hoyISO()}"></div><div class="campo"><label for="a-p">Avance general % (opcional)</label><input type="number" id="a-p" min="0" max="100" inputmode="numeric"></div></div>
      <div class="campo"><label for="a-t">Detalle *</label><textarea id="a-t" placeholder="Avance observado, acuerdos, observaciones de la ITO…"></textarea></div><div id="a-err"></div>
      <div class="acciones der"><button type="button" class="btn" data-c>Cancelar</button><button class="btn btn-primario" type="submit">Guardar</button></div></form>`, raiz => {
      const f = $('#f-av', raiz); $('[data-c]', f).onclick = () => modal.cerrar();
      f.onsubmit = async ev => {
        ev.preventDefault(); const texto = $('#a-t', f).value.trim(), fecha = $('#a-f', f).value;
        if (!texto || !C.esFechaValida(fecha)) return mostrarErrores($('#a-err', f), ['Indique fecha y detalle']);
        const pv = $('#a-p', f).value;
        await D.put('obras', { ...o, avances: [...(o.avances || []), { id: C.uid('av'), fecha, porcentaje: pv === '' ? null : Math.max(0, Math.min(100, Number(pv))), texto, creado: new Date().toISOString() }], actualizada: new Date().toISOString() });
        await D.registrarActividad('obra', o.nombre + ': avance registrado', o.id); modal.cerrar(); toast('Avance registrado'); refrescar();
      };
    });
  }

  // =====================================================================
  // BITÁCORA
  // =====================================================================
  async function itemBitacora(b) {
    const ids = b.fotoIds || [], n = ids.length;
    let mosaico = '';
    if (n) {
      const fs = (await Promise.all(ids.slice(0, 3).map(id => D.get('fotos', id)))).filter(Boolean);
      const k = Math.min(3, fs.length);
      mosaico = `<div class="thumbs n${k}">${fs.map((f, i) => {
        const img = `<img src="${urlObjeto(i === 0 ? f.blob : (f.miniatura || f.blob))}" alt="${esc(f.descripcion || 'Foto de terreno')}" loading="lazy">`;
        return i === k - 1 && n > 3 ? `<div class="mas-wrap">${img}<span class="mas">+${n - 3}</span></div>` : img;
      }).join('')}</div>`;
    }
    const texto = [b.actividades, b.mediciones, b.entregas].filter(Boolean).join(' · ');
    return `<a class="bit-card" href="#/entrada/${b.id}" style="--oc:${esc(colorObra(b.obraId))}">${mosaico}<div class="bit-cuerpo">
      <div class="tit">${tagObra(b.obraId)}${b.problemas ? '<span class="chip err">Problema</span>' : ''}${b.pendientes ? `<span class="chip ${b.pendienteResuelto ? 'ok' : 'warn'}">${b.pendienteResuelto ? 'Pend. resuelto' : 'Pendiente'}</span>` : ''}${n ? `<span class="chip info">${n} foto${n > 1 ? 's' : ''}</span>` : ''}</div>
      <p>${esc(texto.slice(0, 240)) || '<span class="muted">Sin detalle escrito</span>'}</p></div></a>`;
  }
  RUTAS.bitacora = async () => {
    const lista = S.bitacora.filter(b => !UI.bitFiltro || b.obraId === UI.bitFiltro);
    const conBit = S.obras.filter(o => S.bitacora.some(b => b.obraId === o.id) || o.estado !== 'cerrada');
    const nFotos = lista.reduce((s, b) => s + (b.fotoIds || []).length, 0);
    let html = '', diaPrev = '';
    for (const b of lista) {
      if (b.fecha !== diaPrev) { const d = C.parseISO(b.fecha); html += `<div class="dia-sep"><b>${d.getDate()}</b><span>${DIAS3[d.getDay()]} · ${MES3[d.getMonth()]} ${d.getFullYear()}</span></div>`; diaPrev = b.fecha; }
      html += await itemBitacora(b);
    }
    vista().innerHTML = `<div class="seccion-cab"><h2 class="rotulo">${lista.length} registros · ${nFotos} fotos</h2><a class="btn btn-primario" href="#/entrada/nueva">${ic.camara}Registro</a></div>
      <div class="filtros"><button data-filtro="" class="${!UI.bitFiltro ? 'activo' : ''}">Todas</button>${conBit.map(o => `<button data-filtro="${o.id}" style="--oc:${esc(o.color || '#36d6f0')}" class="${UI.bitFiltro === o.id ? 'activo' : ''}"><i></i>${esc(o.codigo || o.nombre)}</button>`).join('')}</div>
      ${lista.length ? html : vacio('Sin registros de bitácora. Crea el primero con fotografías desde el terreno.', '<a class="btn btn-primario" href="#/entrada/nueva">+ Nuevo registro</a>')}`;
    $$('[data-filtro]').forEach(b => b.onclick = () => { UI.bitFiltro = b.dataset.filtro; render(); });
  };

  // Compresión de imágenes: máx. 1920 px, JPEG 85 % + miniatura de 360 px
  async function procesarImagen(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url;
      try { await img.decode(); } catch (_) { throw new Error('No se pudo leer la imagen "' + file.name + '". Use formato JPG o PNG.'); }
      const w = img.naturalWidth, h = img.naturalHeight;
      const lienzo = (max, q) => new Promise((res, rej) => {
        const e = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
        c.width = Math.round(w * e); c.height = Math.round(h * e);
        const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => b ? res({ blob: b, w: c.width, h: c.height }) : rej(new Error('Error al comprimir la imagen')), 'image/jpeg', q);
      });
      const grande = await lienzo(1920, 0.85), mini = await lienzo(360, 0.72);
      return { blob: grande.blob, miniatura: mini.blob, ancho: grande.w, alto: grande.h, nombreOriginal: file.name, tamanoOriginal: file.size };
    } finally { URL.revokeObjectURL(url); }
  }

  RUTAS.entrada = async ([idRaw]) => {
    const [id, qs] = (idRaw || 'nueva').split('?');
    const params = new URLSearchParams(qs || '');
    if (id !== 'nueva') {
      const b = S.bitacora.find(x => x.id === id);
      if (!b) { vista().innerHTML = '<div class="vacio">Registro no encontrado. <a href="#/bitacora">Volver</a></div>'; return; }
      if (params.get('editar') !== '1') return verBitacora(b);
      return formBitacora(b);
    }
    return formBitacora(null, { fecha: params.get('fecha'), obraId: params.get('obra') });
  };

  async function verBitacora(b) {
    const fotos = (await Promise.all((b.fotoIds || []).map(id => D.get('fotos', id)))).filter(Boolean);
    const j = jornadaDe(b.fecha), col = colorObra(b.obraId);
    const sec = (t, v, icono, color, clase = '') => v ? `<div class="bit-sec ${clase}" style="--sc:${color}"><h4>${icono}${t}</h4><p>${esc(v)}</p></div>` : '';
    const portada = fotos[0];
    vista().innerHTML = `<div class="seccion-cab"><a href="#/bitacora" class="btn btn-sm">‹ Bitácora</a>
        <div class="acciones"><a class="btn btn-sm" href="#/entrada/${b.id}?editar=1">Editar</a><button class="btn btn-sm btn-peligro" data-borrar>Eliminar</button></div></div>
      <div class="bit-hero" style="--oc:${esc(col)}">${portada ? `<img src="${urlObjeto(portada.blob)}" data-ver="${portada.id}" alt="${esc(portada.descripcion || 'Fotografía principal')}">` : `<div class="sin-foto">${contornos(b.id, col)}</div>`}
        <div class="cap"><div class="flex wrap" style="gap:6px">${tagObra(b.obraId)}${fotos.length ? `<span class="chip info">${fotos.length} foto${fotos.length > 1 ? 's' : ''}</span>` : ''}</div><b>${esc(C.fechaLarga(b.fecha))}</b>${portada && portada.descripcion ? `<span class="pequeno txt2">${esc(portada.descripcion)}</span>` : ''}</div></div>
      ${!j ? '<div class="aviso mb">' + ic.alerta + '<span>No hay jornada registrada para este día.</span><button class="btn btn-sm" data-reg-jornada>Registrar</button></div>' : ''}
      <div class="bit-secs">${sec('Actividades realizadas', b.actividades, ic.lista, 'var(--amber)')}${sec('Entregado a maestros', b.entregas, ic.martillo, 'var(--violet)')}${sec('Mediciones y replanteos', b.mediciones, ic.regla, 'var(--laser)')}${sec('Problemas detectados', b.problemas, ic.alerta, 'var(--bad)', 'problema')}
        ${b.pendientes ? `<div class="bit-sec" style="--sc:${b.pendienteResuelto ? 'var(--ok)' : 'var(--amber)'}"><h4>${ic.pendiente}Pendientes</h4><p>${esc(b.pendientes)}</p><label class="sel-obra mt" style="padding:9px 12px"><input type="checkbox" id="pend-res" ${b.pendienteResuelto ? 'checked' : ''}><span class="n" style="font-size:15px">Pendiente resuelto</span></label></div>` : ''}
        ${!b.actividades && !b.entregas && !b.mediciones && !b.problemas && !b.pendientes ? '<div class="bit-sec"><p class="muted">Sin texto registrado.</p></div>' : ''}</div>
      <div class="seccion mt"><div class="seccion-cab"><h3 class="rotulo">Registro fotográfico (${fotos.length})</h3></div>
        ${fotos.length ? `<div class="fotos-grid grande">${fotos.map(f => `<div class="foto"><img src="${urlObjeto(f.miniatura || f.blob)}" data-ver="${f.id}" alt="${esc(f.descripcion || 'Fotografía')}"><div class="pie">${esc(f.descripcion || C.fechaCorta(f.fecha))}</div></div>`).join('')}</div>` : vacio('Sin fotografías.')}</div>
      ${(b.historial || []).length > 1 ? `<details class="mt"><summary class="muted pequeno">Historial de cambios (${b.historial.length})</summary><div class="historial mt">${b.historial.slice().reverse().map(h => `<div class="h"><div class="cuando">${fechaHora(h.ts)}</div><div>${esc(h.motivo)}</div>${h.cambios ? `<ul>${h.cambios.map(c => `<li>${esc(c.campo)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</div></details>` : ''}
      <p class="muted pequeno mt mono">Creado ${fechaHora(b.creada)}${b.actualizada !== b.creada ? ' · editado ' + fechaHora(b.actualizada) : ''}</p>`;
    $$('[data-ver]').forEach(im => im.onclick = () => verFoto(fotos.find(f => f.id === im.dataset.ver), fotos));
    const rj = $('[data-reg-jornada]'); if (rj) rj.onclick = () => formJornada(null, { fecha: b.fecha });
    const pr = $('#pend-res'); if (pr) pr.onchange = async () => {
      await D.put('bitacora', { ...b, pendienteResuelto: pr.checked, actualizada: new Date().toISOString(), historial: [...(b.historial || []), { ts: new Date().toISOString(), motivo: pr.checked ? 'Pendiente marcado como resuelto' : 'Pendiente reabierto' }] });
      await D.registrarActividad('bitacora', nombreObra(b.obraId) + ': pendiente ' + (pr.checked ? 'resuelto' : 'reabierto'), b.id);
      toast(pr.checked ? 'Pendiente resuelto' : 'Pendiente reabierto'); refrescar();
    };
    $('[data-borrar]').onclick = async () => {
      const ok = await confirmar('Eliminar registro', `Se eliminará el registro de bitácora del ${C.fechaCorta(b.fecha)} y sus ${fotos.length} fotografías. Esta acción no se puede deshacer.`, { textoOk: 'Eliminar', peligro: true });
      if (!ok) return;
      await D.tx(['bitacora', 'fotos'], 'readwrite', t => { t.objectStore('bitacora').delete(b.id); (b.fotoIds || []).forEach(fid => t.objectStore('fotos').delete(fid)); });
      await D.registrarActividad('bitacora', 'Registro de bitácora eliminado (' + nombreObra(b.obraId) + ' ' + C.fechaCorta(b.fecha) + ')');
      toast('Registro eliminado', 'warn'); await recargar(); location.hash = '#/bitacora';
    };
  }
  // Visor a pantalla completa con navegación (botones, flechas del teclado y deslizamiento)
  function verFoto(f, lista) {
    if (!f) return;
    const v = $('#visor'), fotos = lista && lista.length ? lista : [f];
    let i = Math.max(0, fotos.findIndex(x => x.id === f.id)), u = null;
    const mostrar = () => {
      if (u) URL.revokeObjectURL(u);
      const g = fotos[i]; u = URL.createObjectURL(g.blob);
      $('img', v).src = u;
      $('.visor-pie', v).textContent = [g.descripcion, C.fechaCorta(g.fecha), nombreObra(g.obraId), g.ancho + '×' + g.alto + ' px'].filter(Boolean).join(' · ');
      $('.visor-cont', v).textContent = fotos.length > 1 ? (i + 1) + ' / ' + fotos.length : '';
      $$('.visor-nav', v).forEach(b => b.hidden = fotos.length < 2);
    };
    const mover = d => { i = (i + d + fotos.length) % fotos.length; mostrar(); };
    const tecla = e => { if (e.key === 'ArrowRight') mover(1); if (e.key === 'ArrowLeft') mover(-1); };
    let x0 = null;
    const cerrar = () => { v.hidden = true; $('img', v).src = ''; if (u) URL.revokeObjectURL(u); document.removeEventListener('keydown', tecla); };
    mostrar(); v.hidden = false;
    $('.visor-cerrar', v).onclick = cerrar; v.onclick = e => { if (e.target === v) cerrar(); };
    $('.visor-nav.prev', v).onclick = e => { e.stopPropagation(); mover(-1); };
    $('.visor-nav.next', v).onclick = e => { e.stopPropagation(); mover(1); };
    v.ontouchstart = e => { x0 = e.touches[0].clientX; };
    v.ontouchend = e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50 && fotos.length > 1) mover(dx < 0 ? 1 : -1); x0 = null; };
    document.addEventListener('keydown', tecla);
  }

  async function formBitacora(b, pre = {}) {
    const x = b || { fecha: pre.fecha || C.hoyISO(), obraId: pre.obraId || (jornadaDe(C.hoyISO()) || {}).obraIds?.[0] || '', actividades: '', entregas: '', mediciones: '', problemas: '', pendientes: '', fotoIds: [] };
    const existentes = (await Promise.all((x.fotoIds || []).map(id => D.get('fotos', id)))).filter(Boolean);
    const eliminar = new Set();
    const nuevas = []; // {tmpId, blob, miniatura, ...}
    const obras = S.obras.filter(o => o.estado !== 'cerrada' || o.id === x.obraId);
    const etq = (icono, txt) => `<span style="display:inline-flex;align-items:center;gap:6px">${icono.replace('<svg ', '<svg width="14" height="14" ')}${txt}</span>`;
    vista().innerHTML = `<div class="seccion-cab"><a href="${b ? '#/entrada/' + b.id : '#/bitacora'}" class="btn btn-sm">‹ ${b ? 'Volver al registro' : 'Bitácora'}</a><h2 class="rotulo flex1">${b ? 'Editar registro' : 'Nuevo registro de terreno'}</h2></div>
      <form class="form" id="f-bit" novalidate>
        <div class="captura"><div class="flex mb"><span class="etiqueta flex1" style="margin:0">${etq(ic.camara, 'Registro fotográfico')}</span><span class="pequeno muted mono" id="b-proc"></span></div>
          <div class="subir-fotos"><label class="btn btn-primario">${ic.camara}Tomar foto<input type="file" accept="image/*" capture="environment" id="b-cam"></label>
            <label class="btn">${ic.foto}Galería<input type="file" accept="image/*" multiple id="b-gal"></label></div>
          <div class="fotos-grid mt" id="b-fotos"></div></div>
        <div class="panel form">
        <div class="fila"><div class="campo"><label for="b-f">Fecha</label><input type="date" id="b-f" value="${esc(x.fecha)}" min="${C.FECHA_INICIO}"></div>
          <div class="campo"><label for="b-o">Obra *</label><select id="b-o"><option value="">Seleccione…</option>${obras.map(o => `<option value="${o.id}" ${x.obraId === o.id ? 'selected' : ''}>${esc(o.nombre)}</option>`).join('')}</select></div></div>
        <div class="campo"><label for="b-act">${etq(ic.lista, 'Actividades realizadas')}</label><textarea id="b-act">${esc(x.actividades)}</textarea></div>
        <div class="campo"><label for="b-ent">${etq(ic.martillo, 'Trabajos entregados a maestros')}</label><textarea id="b-ent" placeholder="Ej: Ejes de soleras entregados a maestro Juan, tramo A-B">${esc(x.entregas)}</textarea></div>
        <div class="campo"><label for="b-med">${etq(ic.regla, 'Mediciones y replanteos')}</label><textarea id="b-med" placeholder="Ej: Replanteo de 45 ml de solera, cotas de piso terminado NPT…">${esc(x.mediciones)}</textarea></div>
        <div class="campo"><label for="b-pro">${etq(ic.alerta, 'Problemas detectados')}</label><textarea id="b-pro">${esc(x.problemas)}</textarea></div>
        <div class="campo"><label for="b-pen">${etq(ic.pendiente, 'Pendientes')}</label><textarea id="b-pen">${esc(x.pendientes)}</textarea></div>
        ${b ? '<div class="campo"><label for="b-mot">Motivo de la edición (opcional)</label><input id="b-mot"></div>' : ''}
        <div id="b-err"></div>
        <div class="acciones der"><a class="btn" href="${b ? '#/entrada/' + b.id : '#/bitacora'}">Cancelar</a><button class="btn btn-primario" type="submit" id="b-guardar">Guardar registro</button></div>
        </div>
      </form>`;
    const f = $('#f-bit');
    const pintarFotos = () => {
      $('#b-fotos').innerHTML = existentes.filter(p => !eliminar.has(p.id)).map(p => `<div class="foto"><img src="${urlObjeto(p.miniatura || p.blob)}" alt=""><button type="button" class="quitar" data-quitar-ex="${p.id}" aria-label="Quitar foto">✕</button><div class="pie">${esc(p.descripcion || 'guardada')}</div></div>`).join('') +
        nuevas.map(p => `<div class="foto"><img src="${p.url}" alt=""><button type="button" class="quitar" data-quitar-nv="${p.tmp}" aria-label="Quitar foto">✕</button><input class="pie" style="border:0;width:100%;background:rgba(0,0,0,.75);color:#fff;font-size:11px" placeholder="Descripción" data-desc="${p.tmp}" value="${esc(p.descripcion)}"></div>`).join('');
      $$('[data-quitar-ex]').forEach(bt => bt.onclick = () => { eliminar.add(bt.dataset.quitarEx); pintarFotos(); });
      $$('[data-quitar-nv]').forEach(bt => bt.onclick = () => { const i = nuevas.findIndex(n => n.tmp === bt.dataset.quitarNv); URL.revokeObjectURL(nuevas[i].url); nuevas.splice(i, 1); pintarFotos(); });
      $$('[data-desc]').forEach(inp => inp.oninput = () => { nuevas.find(n => n.tmp === inp.dataset.desc).descripcion = inp.value; });
    };
    pintarFotos();
    const agregar = async files => {
      const lista = [...files]; if (!lista.length) return;
      $('#b-guardar').disabled = true;
      for (let i = 0; i < lista.length; i++) {
        $('#b-proc').textContent = `Procesando foto ${i + 1} de ${lista.length}…`;
        try { const p = await procesarImagen(lista[i]); p.tmp = C.uid('tmp'); p.url = URL.createObjectURL(p.miniatura); p.descripcion = ''; nuevas.push(p); }
        catch (e) { toast(e.message, 'err', 5000); }
      }
      $('#b-proc').textContent = ''; $('#b-guardar').disabled = false; pintarFotos();
    };
    $('#b-cam').onchange = e => { agregar(e.target.files); e.target.value = ''; };
    $('#b-gal').onchange = e => { agregar(e.target.files); e.target.value = ''; };
    if (UI.fotosPendientes) { const fp = UI.fotosPendientes; UI.fotosPendientes = null; agregar(fp); }
    f.onsubmit = async ev => {
      ev.preventDefault();
      const d = { fecha: $('#b-f').value, obraId: $('#b-o').value, actividades: $('#b-act').value.trim(), entregas: $('#b-ent').value.trim(), mediciones: $('#b-med').value.trim(), problemas: $('#b-pro').value.trim(), pendientes: $('#b-pen').value.trim() };
      const err = [];
      if (!C.esFechaValida(d.fecha)) err.push('Fecha inválida'); else if (d.fecha < C.FECHA_INICIO) err.push('El historial comienza el ' + C.fechaCorta(C.FECHA_INICIO));
      if (!d.obraId) err.push('Seleccione la obra');
      if (!d.actividades && !d.entregas && !d.mediciones && !d.problemas && !d.pendientes && !nuevas.length && !existentes.filter(p => !eliminar.has(p.id)).length) err.push('Registre al menos un campo o una fotografía');
      if (err.length) return mostrarErrores($('#b-err'), err);
      $('#b-guardar').disabled = true;
      const ahora = new Date().toISOString(), id = b ? b.id : C.uid('bit');
      const fotosNuevas = nuevas.map(n => ({ id: C.uid('foto'), bitacoraId: id, obraId: d.obraId, fecha: d.fecha, blob: n.blob, miniatura: n.miniatura, descripcion: (n.descripcion || '').trim(), ancho: n.ancho, alto: n.alto, nombreOriginal: n.nombreOriginal, tamano: n.blob.size, creada: ahora }));
      const fotoIds = [...(x.fotoIds || []).filter(fid => !eliminar.has(fid)), ...fotosNuevas.map(p => p.id)];
      const reg = { ...(b || {}), id, ...d, fotoIds, pendienteResuelto: b ? !!b.pendienteResuelto : false, creada: b ? b.creada : ahora, actualizada: ahora, historial: [...((b && b.historial) || [])] };
      if (b) {
        const cambios = C.diferencias(b, reg, { fecha: 'Fecha', obraId: 'Obra', actividades: 'Actividades', entregas: 'Entregas a maestros', mediciones: 'Mediciones', problemas: 'Problemas', pendientes: 'Pendientes' });
        if (fotosNuevas.length) cambios.push({ campo: fotosNuevas.length + ' foto(s) agregada(s)' });
        if (eliminar.size) cambios.push({ campo: eliminar.size + ' foto(s) eliminada(s)' });
        reg.historial.push({ ts: ahora, motivo: ($('#b-mot') && $('#b-mot').value.trim()) || 'Edición', cambios });
      } else reg.historial.push({ ts: ahora, motivo: 'Registro creado' });
      try {
        await D.tx(['bitacora', 'fotos'], 'readwrite', t => {
          t.objectStore('bitacora').put(reg);
          fotosNuevas.forEach(p => t.objectStore('fotos').put(p));
          eliminar.forEach(fid => t.objectStore('fotos').delete(fid));
          // Si cambia obra/fecha, actualizar metadatos de fotos existentes
          existentes.filter(p => !eliminar.has(p.id)).forEach(p => t.objectStore('fotos').put({ ...p, obraId: d.obraId, fecha: d.fecha }));
        });
      } catch (e) {
        $('#b-guardar').disabled = false;
        return mostrarErrores($('#b-err'), ['No se pudo guardar: ' + e.message + (e.name === 'QuotaExceededError' ? ' (almacenamiento lleno)' : '')]);
      }
      nuevas.forEach(n => URL.revokeObjectURL(n.url));
      await D.registrarActividad('bitacora', (b ? 'Bitácora editada: ' : 'Bitácora: ') + nombreObra(d.obraId) + ' ' + C.fechaCorta(d.fecha) + (fotosNuevas.length ? ' · ' + fotosNuevas.length + ' foto(s)' : ''), id);
      toast('Registro de bitácora guardado'); await recargar(); location.hash = '#/entrada/' + id;
    };
  }

  // =====================================================================
  // FINANZAS
  // =====================================================================
  RUTAS.finanzas = async () => {
    const g = C.saldoGlobal(S.jornadas, S.pagos), tab = UI.fin.tab;
    const jsAct = S.jornadas.filter(j => !j.anulada).slice().sort((a, b) => a.fecha.localeCompare(b.fecha));
    const psAct = S.pagos.filter(p => !p.anulado).slice().sort((a, b) => a.fecha.localeCompare(b.fecha));
    let cont = '';
    if (tab === 'resumen') {
      const sem = C.resumenPeriodos(S.jornadas, S.pagos, 'semana'), mes = C.resumenPeriodos(S.jornadas, S.pagos, 'mes');
      const acum = (lista, campo) => { let s = 0; const m = new Map(); lista.forEach(x => { s += x[campo]; m.set(x.fecha, s); }); return [...m.entries()]; };
      const curva = jsAct.length || psAct.length ? graficoAcumulado([{ color: '#f7b32b', puntos: acum(jsAct, 'tarifa') }, { color: '#46d98a', puntos: acum(psAct, 'monto') }]) : '';
      const meses = mes.slice(0, 6).reverse();
      const tabla = (filas, etq) => filas.length ? `<div class="tabla-wrap"><table class="tabla"><thead><tr><th>${etq}</th><th class="n">Jorn.</th><th class="n">Devengado</th><th class="n">Recibido</th><th class="n">Diferencia</th></tr></thead><tbody>
        ${filas.map(r => `<tr><td>${etq === 'Semana' ? etqSemana(r.desde) + '–' + etqSemana(r.hasta) : esc(C.nombreMes(r.clave))}</td><td class="n">${r.jornadas}</td><td class="n">${C.clp(r.devengado)}</td><td class="n">${C.clp(r.recibido)}</td><td class="n ${r.diferencia > 0 ? 'err' : 'ok'}">${C.clp(r.diferencia)}</td></tr>`).join('')}</tbody></table></div>` : vacio('Sin movimientos.');
      cont = (curva ? `<div class="dos-col mb"><div class="panel"><div class="seccion-cab"><h3 class="rotulo">Acumulado</h3></div>${curva}<div class="g-leyenda"><span><i class="leyenda-c" style="background:#f7b32b"></i>Devengado</span><span><i class="leyenda-c" style="background:#46d98a"></i>Recibido</span><span class="muted">La brecha es lo pendiente</span></div></div>
          <div class="panel"><div class="seccion-cab"><h3 class="rotulo">Por mes</h3></div>${graficoBarras(meses.map(r => ({ lbl: C.MESES[Number(r.clave.slice(5)) - 1].slice(0, 3).toUpperCase(), valores: [r.devengado, r.recibido], actual: r.clave === C.mesDe(C.hoyISO()) })), ['#f7b32b', '#46d98a'])}</div></div>` : '') +
        `<div class="seccion"><div class="seccion-cab"><h3 class="rotulo">Resumen mensual</h3></div>${tabla(mes, 'Mes')}</div><div class="seccion"><div class="seccion-cab"><h3 class="rotulo">Resumen semanal (lun–dom)</h3></div>${tabla(sem, 'Semana')}</div>
        <p class="muted pequeno">La diferencia por período compara lo devengado con los pagos recibidos con fecha dentro de ese período. El saldo pendiente real es el acumulado total.</p>`;
    } else if (tab === 'jornadas') {
      const asig = C.asignarPagos(S.jornadas, S.pagos).porJornada;
      const js = S.jornadas.filter(j => !j.anulada);
      const cuenta = e => js.filter(j => asig[j.id].estado === e).length;
      cont = js.length ? `<div class="resumen-periodo"><div><small>Pagadas</small><b class="ok">${cuenta('pagada')}</b></div><div><small>Parciales</small><b class="warn">${cuenta('parcial')}</b></div><div><small>Pendientes</small><b class="err">${cuenta('pendiente')}</b></div></div>
        <div class="lista">${js.map(j => { const a = asig[j.id], pct = Math.round(a.pagado / j.tarifa * 100); return `<button class="item" data-jornada="${j.id}">${bloqueFecha(j.fecha)}<div class="cuerpo"><div class="tit">${j.obraIds.map(tagObra).join('')}</div><div class="meta">${esc(reglaCorta(j))}${a.estado === 'parcial' ? ' · cubierto ' + C.clp(a.pagado) + ', falta ' + C.clp(a.pendiente) : ''}</div>
          <div class="progreso mt"><i style="width:${pct}%;background:${{ pagada: 'var(--ok)', parcial: 'var(--amber)', pendiente: 'var(--bad)' }[a.estado]}"></i></div></div>
        <div class="der"><div class="monto">${C.clp(j.tarifa)}</div><span class="chip ${{ pagada: 'ok', parcial: 'warn', pendiente: 'err' }[a.estado]}">${a.estado}</span></div></button>`; }).join('')}</div>
        <div class="panel mt flex"><b class="flex1">Total ${js.length} jornadas</b><span class="mono">${C.clp(g.devengado)}</span></div>
        <p class="muted pequeno mt">Los pagos se aplican a las jornadas más antiguas primero para indicar qué días están cubiertos.</p>` : vacio('Sin jornadas registradas.');
    } else if (tab === 'pagos') {
      // Saldo después de cada pago (solo visualización): devengado hasta esa fecha − recibido acumulado
      const saldoTras = new Map(); let rec = 0;
      psAct.forEach(p => { rec += p.monto; saldoTras.set(p.id, jsAct.filter(j => j.fecha <= p.fecha).reduce((s, j) => s + j.tarifa, 0) - rec); });
      const ps = S.pagos;
      cont = `<div class="acciones mb"><button class="btn btn-primario" data-pago="">${ic.pago}Registrar pago / abono</button></div>` + (ps.length ? `<div class="lista ledger">${ps.map(p => `<button class="item" data-pago="${p.id}" ${p.anulado ? 'style="opacity:.5"' : ''}>${bloqueFecha(p.fecha)}<div class="cuerpo"><div class="tit">${esc(p.medio)} ${p.tipo === 'abono' ? '<span class="chip warn">Abono parcial</span>' : '<span class="chip ok">Pago</span>'}${p.anulado ? '<span class="chip err">Anulado</span>' : ''}</div>
        <div class="meta">${esc([p.periodo, p.observacion].filter(Boolean).join(' · ')) || '&nbsp;'}</div>${saldoTras.has(p.id) ? `<div class="saldo-linea">Saldo después del pago: ${C.clp(Math.max(0, saldoTras.get(p.id)))}</div>` : ''}</div><div class="der"><div class="monto ok">+${C.clp(p.monto)}</div></div></button>`).join('')}</div>` : vacio('Sin pagos registrados.', `<button class="btn btn-primario" data-pago="">Registrar el primer pago</button>`));
    } else if (tab === 'tarifas') {
      const vig = C.tarifaVigente(S.tarifas, C.hoyISO());
      cont = `<div class="nota mb">Cada jornada guarda la tarifa con que fue registrada. Una nueva tarifa solo se aplica a jornadas con fecha igual o posterior a su vigencia; las ya registradas no cambian.</div>
        <div class="lista">${S.tarifas.slice().reverse().map(t => `<div class="panel tarifa-card" style="${vig && vig.id === t.id ? 'border-color:rgba(247,179,43,.5)' : ''}"><div><small>Vigente desde</small><div class="vig">${C.fechaCorta(t.desde)}</div>${vig && vig.id === t.id ? '<span class="chip ok mt">vigente</span>' : ''}</div>
          <div><small>Solo Puente Alto</small><b class="laser">${C.clp(t.puenteAlto)}</b></div><div><small>Otras obras</small><b class="warn">${C.clp(t.general)}</b></div>${t.nota ? `<div class="pequeno txt2" style="grid-column:1/-1">${esc(t.nota)}</div>` : ''}</div>`).join('')}</div>
        <div class="acciones mt"><button class="btn" data-nueva-tarifa>+ Nueva tarifa</button></div>`;
    }
    vista().innerHTML = `<div class="dash mb"><div class="d-saldo" style="grid-column:1/-1">${tarjetaSaldo(false)}</div></div>
      <div class="tabs mb">${['resumen', 'jornadas', 'pagos', 'tarifas'].map(t => `<button data-ftab="${t}" class="${tab === t ? 'activo' : ''}">${{ resumen: 'Resumen', jornadas: 'Jornadas', pagos: 'Pagos', tarifas: 'Tarifas' }[t]}</button>`).join('')}</div>
      ${cont}`;
    $$('[data-ftab]').forEach(b => b.onclick = () => { UI.fin.tab = b.dataset.ftab; render(); });
    $$('[data-pago]').forEach(b => b.onclick = () => formPago(S.pagos.find(p => p.id === b.dataset.pago)));
    $$('[data-jornada]').forEach(b => b.onclick = () => detalleJornada(b.dataset.jornada));
    const nt = $('[data-nueva-tarifa]'); if (nt) nt.onclick = formTarifa;
  };
  function formPago(p) {
    const g = C.saldoGlobal(S.jornadas, S.pagos);
    const x = p || { fecha: C.hoyISO(), monto: '', medio: 'Transferencia', tipo: 'abono', periodo: '', observacion: '' };
    modal.abrir(p ? 'Pago del ' + C.fechaCorta(p.fecha) : 'Registrar pago / abono', `<form class="form" id="f-pago" novalidate>
      ${!p ? `<div class="nota">Saldo pendiente actual: <b class="mono">${C.clp(g.pendiente)}</b></div>` : ''}
      ${p && p.anulado ? `<div class="error-form">Pago anulado: ${esc(p.anuladoMotivo || '')}</div>` : ''}
      <div class="fila"><div class="campo"><label for="pg-f">Fecha de pago</label><input type="date" id="pg-f" value="${esc(x.fecha)}"></div>
        <div class="campo"><label for="pg-m">Monto recibido (CLP)</label><input id="pg-m" inputmode="numeric" class="mono" value="${x.monto ? C.clp(x.monto) : ''}" placeholder="$0"></div></div>
      <div class="fila"><div class="campo"><label for="pg-me">Forma de pago</label><select id="pg-me">${['Transferencia', 'Efectivo', 'Depósito', 'Cheque', 'Otro'].map(m => `<option ${x.medio === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
        <div class="campo"><label for="pg-t">Tipo</label><select id="pg-t"><option value="abono" ${x.tipo === 'abono' ? 'selected' : ''}>Abono parcial</option><option value="pago" ${x.tipo === 'pago' ? 'selected' : ''}>Pago total del período</option></select></div></div>
      <div class="campo"><label for="pg-pe">Período que cubre (referencia)</label><input id="pg-pe" value="${esc(x.periodo)}" placeholder="Ej: semana 23 al 27 de noviembre"></div>
      <div class="campo"><label for="pg-o">Observación</label><textarea id="pg-o" placeholder="Quién pagó, N° de transferencia…">${esc(x.observacion)}</textarea></div>
      ${!p ? `<div class="acciones"><button type="button" class="btn btn-sm" data-saldo>Usar saldo pendiente (${C.clp(g.pendiente)})</button></div>` : ''}
      ${p ? '<div class="campo"><label for="pg-mot">Motivo de la corrección *</label><input id="pg-mot"></div>' : ''}
      <div id="pg-err"></div>
      ${p && (p.historial || []).length > 1 ? `<details><summary class="muted pequeno">Historial (${p.historial.length})</summary><div class="historial mt">${p.historial.slice().reverse().map(h => `<div class="h"><div class="cuando">${fechaHora(h.ts)}</div><div>${esc(h.motivo)}</div>${h.cambios ? `<ul>${h.cambios.map(c => `<li>${esc(c.campo)}: <s>${esc(c.campo === 'Monto' ? C.clp(c.antes) : c.antes)}</s> → ${esc(c.campo === 'Monto' ? C.clp(c.despues) : c.despues)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</div></details>` : ''}
      <div class="acciones der">${p ? (p.anulado ? '' : '<button type="button" class="btn btn-peligro" data-anular>Anular</button>') : ''}<button type="button" class="btn" data-c>Cancelar</button>${!p || !p.anulado ? `<button class="btn btn-primario" type="submit">${p ? 'Guardar corrección' : 'Registrar pago'}</button>` : ''}</div></form>`, raiz => {
      const f = $('#f-pago', raiz); $('[data-c]', f).onclick = () => modal.cerrar();
      const m = $('#pg-m', f);
      m.oninput = () => { const v = C.parseMonto(m.value); m.value = isNaN(v) ? '' : C.clp(v); };
      const bs = $('[data-saldo]', f); if (bs) bs.onclick = () => { m.value = C.clp(g.pendiente); $('#pg-t', f).value = 'pago'; };
      const an = $('[data-anular]', f); if (an) an.onclick = async () => {
        modal.cerrar();
        const motivo = await confirmar('Anular pago', `El pago de ${C.clp(p.monto)} del ${C.fechaCorta(p.fecha)} dejará de contar en los totales. Se conserva en el historial.`, { textoOk: 'Anular pago', peligro: true, pedirMotivo: true });
        if (!motivo) return;
        const ahora = new Date().toISOString();
        await D.put('pagos', { ...p, anulado: true, anuladoMotivo: motivo, actualizado: ahora, historial: [...(p.historial || []), { ts: ahora, motivo: 'Anulado: ' + motivo }] });
        await D.registrarActividad('pago', 'Pago ' + C.clp(p.monto) + ' del ' + C.fechaCorta(p.fecha) + ' anulado', p.id); toast('Pago anulado', 'warn'); refrescar();
      };
      f.onsubmit = async ev => {
        ev.preventDefault();
        const d = { fecha: $('#pg-f', f).value, monto: C.parseMonto(m.value), medio: $('#pg-me', f).value, tipo: $('#pg-t', f).value, periodo: $('#pg-pe', f).value.trim(), observacion: $('#pg-o', f).value.trim() };
        const err = C.validarPago(d); let motivo = '';
        if (p) { motivo = $('#pg-mot', f).value.trim(); if (!motivo) err.push('Indique el motivo de la corrección'); }
        if (err.length) return mostrarErrores($('#pg-err', f), err);
        const ahora = new Date().toISOString();
        const reg = { ...(p || { id: C.uid('pago'), creado: ahora, anulado: false, historial: [{ ts: ahora, motivo: 'Pago registrado' }] }), ...d, actualizado: ahora };
        if (p) {
          const cambios = C.diferencias(p, reg, { fecha: 'Fecha', monto: 'Monto', medio: 'Forma de pago', tipo: 'Tipo', periodo: 'Período', observacion: 'Observación' });
          if (!cambios.length) { modal.cerrar(); return; }
          const { historial, ...previo } = p; reg.historial = [...(p.historial || []), { ts: ahora, motivo, cambios, anterior: previo }];
        }
        await D.put('pagos', reg);
        await D.registrarActividad('pago', (p ? 'Pago corregido: ' : (d.tipo === 'abono' ? 'Abono recibido: ' : 'Pago recibido: ')) + C.clp(d.monto) + ' (' + d.medio + ')', reg.id);
        modal.cerrar(); toast(p ? 'Pago corregido' : 'Pago registrado'); refrescar();
      };
    });
  }
  function formTarifa() {
    const vig = C.tarifaVigente(S.tarifas, C.hoyISO()) || {};
    modal.abrir('Nueva tarifa', `<form class="form" id="f-tar" novalidate><div class="nota">Las jornadas ya registradas conservan su tarifa. La nueva tarifa aplica a jornadas con fecha desde la vigencia indicada.</div>
      <div class="campo"><label for="t-d">Vigente desde</label><input type="date" id="t-d" value="${C.hoyISO()}" min="${C.FECHA_INICIO}"></div>
      <div class="fila"><div class="campo"><label for="t-pa">Solo Puente Alto</label><input id="t-pa" inputmode="numeric" class="mono" value="${C.clp(vig.puenteAlto)}"></div><div class="campo"><label for="t-g">Otras obras</label><input id="t-g" inputmode="numeric" class="mono" value="${C.clp(vig.general)}"></div></div>
      <div class="campo"><label for="t-n">Nota</label><input id="t-n" placeholder="Ej: reajuste acordado con…"></div><div id="t-err"></div>
      <div class="acciones der"><button type="button" class="btn" data-c>Cancelar</button><button class="btn btn-primario" type="submit">Guardar tarifa</button></div></form>`, raiz => {
      const f = $('#f-tar', raiz); $('[data-c]', f).onclick = () => modal.cerrar();
      f.onsubmit = async ev => {
        ev.preventDefault();
        const desde = $('#t-d', f).value, pa = C.parseMonto($('#t-pa', f).value), ge = C.parseMonto($('#t-g', f).value), err = [];
        if (!C.esFechaValida(desde)) err.push('Fecha inválida');
        if (!(pa > 0) || !(ge > 0)) err.push('Montos inválidos');
        if (S.tarifas.some(t => t.desde === desde)) err.push('Ya existe una tarifa con esa fecha de vigencia');
        if (err.length) return mostrarErrores($('#t-err', f), err);
        const afectadas = S.jornadas.filter(j => !j.anulada && j.fecha >= desde).length;
        await D.put('tarifas', { id: 'T' + desde, desde, puenteAlto: pa, general: ge, nota: $('#t-n', f).value.trim(), creada: new Date().toISOString() });
        await D.registrarActividad('tarifa', 'Nueva tarifa desde ' + C.fechaCorta(desde) + ': PA ' + C.clp(pa) + ' / general ' + C.clp(ge));
        modal.cerrar(); toast('Tarifa guardada' + (afectadas ? ` · ${afectadas} jornada(s) existentes conservan su valor original` : '')); refrescar();
      };
    });
  }

  // =====================================================================
  // INFORMES
  // =====================================================================
  const INF_ICONOS = { asistencia: ic.asistencia, remuneraciones: ic.pago, obra: ic.obras, actividades: ic.bitacora, fotos: ic.camara };
  const INF_DESC = { asistencia: 'Entradas, salidas y horas por día', remuneraciones: 'Jornadas valorizadas, pagos y saldo', obra: 'Ficha, partidas, visitas y bitácora', actividades: 'Bitácora: trabajos, problemas, pendientes', fotos: 'Fotografías con fecha y obra' };
  RUTAS.informes = async () => {
    const hoy = C.hoyISO(), mes = C.mesDe(hoy);
    const st = UI.inf || (UI.inf = { tipo: 'asistencia', desde: C.FECHA_INICIO, hasta: hoy, obra: '' });
    vista().innerHTML = `<div class="seccion-cab"><h2 class="rotulo">1 · Tipo de informe</h2></div>
      <div class="tipos mb">${OC.reports.TIPOS.map(t => `<button class="tipo ${st.tipo === t.id ? 'activo' : ''}" data-tipo="${t.id}">${INF_ICONOS[t.id]}<b>${esc(t.nombre.replace('Informe de ', '').replace('Informe individual ', '').replace(' (bitácora)', ''))}</b><small>${esc(INF_DESC[t.id])}</small></button>`).join('')}</div>
      <div class="seccion-cab"><h2 class="rotulo">2 · Período y obra</h2></div>
      <div class="panel form mb">
        <div class="rango-chips">${[['semana', 'Esta semana'], ['mes', 'Este mes'], ['mesant', 'Mes anterior'], ['todo', 'Todo']].map(([k, t]) => `<button class="btn btn-sm" data-rango="${k}">${t}</button>`).join('')}</div>
        <div class="fila"><div class="campo"><label for="i-d">Desde</label><input type="date" id="i-d" value="${st.desde}"></div><div class="campo"><label for="i-h">Hasta</label><input type="date" id="i-h" value="${st.hasta}"></div></div>
        <div class="campo"><label for="i-o">Obra</label><select id="i-o"><option value="">Todas las obras</option>${S.obras.map(o => `<option value="${o.id}" ${st.obra === o.id ? 'selected' : ''}>${esc(o.nombre)}</option>`).join('')}</select><div class="ayuda" id="i-ayuda"></div></div>
      </div>
      <div class="seccion-cab"><h2 class="rotulo">3 · Exportar</h2></div>
      <div class="export-bar mb"><button class="btn btn-primario" data-exp="pdf">${ic.informes}PDF</button><button class="btn btn-laser" data-exp="csv">${ic.lista}CSV · Excel</button></div>
      <div class="seccion mt"><div class="seccion-cab"><h3 class="rotulo">Vista previa</h3><span class="muted pequeno mono" id="i-cuenta"></span></div><div id="i-prev"></div></div>`;
    const leer = () => { st.desde = $('#i-d').value; st.hasta = $('#i-h').value; st.obra = $('#i-o').value; return st; };
    const prev = async () => {
      leer();
      const tipo = OC.reports.TIPOS.find(t => t.id === st.tipo);
      $('#i-ayuda').textContent = tipo.requiereObra ? 'Este informe requiere seleccionar una obra.' : '';
      if (st.desde > st.hasta) { $('#i-prev').innerHTML = '<div class="error-form">La fecha "desde" es posterior a "hasta".</div>'; return; }
      if (tipo.requiereObra && !st.obra) { $('#i-prev').innerHTML = vacio('Seleccione una obra.'); $('#i-cuenta').textContent = ''; return; }
      const inf = await OC.reports.generar(st, S);
      $('#i-cuenta').textContent = inf.filas.length + ' fila(s)';
      let grafico = '';
      if (st.tipo === 'asistencia' && inf.filas.length) grafico = `<div class="panel mb"><div class="seccion-cab"><h3 class="rotulo">Horas por jornada</h3></div>${graficoBarras(inf.filas.slice(-14).map(j => ({ lbl: j.fecha.slice(8), valores: [j.horas || 0] })), ['#36d6f0'], v => v.toFixed(v < 10 ? 1 : 0) + 'h')}</div>`;
      if (st.tipo === 'remuneraciones' && inf.semanas && inf.semanas.length) grafico = `<div class="panel mb"><div class="seccion-cab"><h3 class="rotulo">Por semana</h3></div>${graficoBarras(inf.semanas.slice(-8).map(r => ({ lbl: etqSemana(r.desde), valores: [r.devengado, r.recibido] })), ['#f7b32b', '#46d98a'])}<div class="g-leyenda"><span><i class="leyenda-c" style="background:#f7b32b"></i>Devengado</span><span><i class="leyenda-c" style="background:#46d98a"></i>Recibido</span></div></div>`;
      if (st.tipo === 'fotos' && inf.filas.length) grafico = `<div class="fotos-grid mb">${inf.filas.slice(0, 12).map(f => `<div class="foto"><img src="${urlObjeto(f.miniatura || f.blob)}" alt="${esc(f.descripcion || 'Foto')}" loading="lazy"><div class="pie">${esc(C.fechaCorta(f.fecha).slice(0, 5) + ' · ' + nombreObra(f.obraId))}</div></div>`).join('')}</div>`;
      $('#i-prev').innerHTML = (inf.resumen ? `<div class="grid-kpi mb">${inf.resumen.map((r, i) => `<div class="kpi" style="--c:${['var(--laser)', 'var(--amber)', 'var(--ok)', 'var(--bad)'][i % 4]}"><div class="etq">${esc(r[0])}</div><div class="val">${esc(r[1])}</div></div>`).join('')}</div>` : '') + grafico +
        (inf.filas.length ? `<div class="tabla-wrap"><table class="tabla"><thead><tr>${inf.columnas.map(c => `<th class="${c.num ? 'n' : ''}">${esc(c.titulo)}</th>`).join('')}</tr></thead><tbody>${inf.filas.slice(0, 200).map(f => `<tr>${inf.columnas.map(c => `<td class="${c.num ? 'n' : ''}">${esc(OC.reports.valorCelda(c, f))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${inf.filas.length > 200 ? '<p class="muted pequeno">Mostrando 200 filas; la exportación incluye todas.</p>' : ''}` : vacio('Sin datos para los filtros seleccionados.'));
    };
    $$('[data-tipo]').forEach(b => b.onclick = () => { st.tipo = b.dataset.tipo; $$('[data-tipo]').forEach(x => x.classList.toggle('activo', x === b)); prev(); });
    ['#i-d', '#i-h', '#i-o'].forEach(s => $(s).onchange = prev);
    $$('[data-rango]').forEach(b => b.onclick = () => {
      const k = b.dataset.rango;
      if (k === 'semana') { $('#i-d').value = C.inicioSemana(hoy); $('#i-h').value = C.finSemana(hoy); }
      if (k === 'mes') { $('#i-d').value = C.inicioMes(mes); $('#i-h').value = C.finMes(mes); }
      if (k === 'mesant') { const d = C.parseISO(mes + '-01'); d.setMonth(d.getMonth() - 1); const m2 = C.mesDe(C.hoyISO(d)); $('#i-d').value = C.inicioMes(m2); $('#i-h').value = C.finMes(m2); }
      if (k === 'todo') { $('#i-d').value = C.FECHA_INICIO; $('#i-h').value = hoy > C.FECHA_INICIO ? hoy : C.FECHA_INICIO; }
      prev();
    });
    $$('[data-exp]').forEach(b => b.onclick = async () => {
      leer(); const tipo = OC.reports.TIPOS.find(t => t.id === st.tipo);
      if (tipo.requiereObra && !st.obra) return toast('Seleccione una obra', 'err');
      if (st.desde > st.hasta) return toast('Rango de fechas inválido', 'err');
      b.disabled = true; const html = b.innerHTML; b.textContent = 'Generando…';
      try {
        const r = b.dataset.exp === 'pdf' ? await OC.reports.exportarPDF(st, S) : await OC.reports.exportarCSV(st, S);
        descargar(r.blob, r.nombre); toast('Informe generado: ' + r.nombre);
      } catch (e) { console.error(e); toast('Error al generar: ' + e.message, 'err', 6000); }
      finally { b.disabled = false; b.innerHTML = html; }
    });
    prev();
  };

  // =====================================================================
  // RESPALDO
  // =====================================================================
  RUTAS.respaldo = async () => {
    const uso = await D.estimarUso();
    const nFotos = (await D.getAll('fotos')).length;
    vista().innerHTML = `<div class="grid-kpi mb">
        <div class="kpi" style="--c:${S.persistente ? 'var(--ok)' : 'var(--amber)'}"><div class="etq">Almacenamiento</div><div class="val" style="font-size:17px">${S.persistente ? 'Persistente' : 'Estándar'}</div><div class="sub">${S.persistente ? 'El sistema no borrará los datos' : 'Instala la app para protegerlo mejor'}</div></div>
        <div class="kpi" style="--c:var(--laser)"><div class="etq">Espacio usado</div><div class="val" style="font-size:17px">${uso ? (uso.usage / 1048576).toFixed(1) + ' MB' : '—'}</div><div class="sub">${uso && uso.quota ? 'de ' + (uso.quota / 1073741824).toFixed(1) + ' GB disponibles' : ''}</div></div>
        <div class="kpi" style="--c:var(--violet)"><div class="etq">Último respaldo</div><div class="val" style="font-size:17px">${S.ultimoRespaldo ? fechaHora(S.ultimoRespaldo) : 'Nunca'}</div><div class="sub">${S.jornadas.length} jornadas · ${S.pagos.length} pagos · ${S.bitacora.length} bitácoras · ${nFotos} fotos</div></div></div>
      <div class="panel"><h3 class="etiqueta">Crear respaldo</h3><p class="txt2 pequeno">Descarga un archivo .json con toda la información, incluidas las fotografías. Guárdalo en Google Drive o envíatelo por correo. Recomendado una vez por semana.</p>
        <button class="btn btn-primario" data-exportar>⇩ Descargar respaldo completo</button><div id="r-prog" class="pequeno muted mt"></div></div>
      <div class="panel"><h3 class="etiqueta">Restaurar respaldo</h3><p class="txt2 pequeno">Importa un archivo de respaldo de OBRA CONTROL. <b>Combinar</b> agrega y actualiza registros sin borrar los actuales. <b>Reemplazar</b> deja la app exactamente igual al respaldo.</p>
        <label class="btn">Seleccionar archivo de respaldo<input type="file" accept=".json,application/json" id="r-arch" hidden></label><div id="r-info" class="mt"></div></div>
      <div class="panel"><h3 class="etiqueta">Exportar datos (CSV)</h3><p class="txt2 pequeno">Tablas completas para Excel: jornadas, pagos, bitácora y obras.</p>
        <div class="acciones">${['jornadas', 'pagos', 'bitacora', 'obras'].map(t => `<button class="btn btn-sm" data-csv="${t}">${t}</button>`).join('')}</div></div>
      <div class="panel"><h3 class="etiqueta">Aplicación</h3><dl class="kv"><dt>Versión</dt><dd class="mono">${APP_VERSION}</dd><dt>Instalada</dt><dd>${matchMedia('(display-mode: standalone)').matches ? 'Sí (modo app)' : 'No (navegador)'}</dd><dt>Offline</dt><dd>${navigator.serviceWorker && navigator.serviceWorker.controller ? 'Activo' : 'Se activa en la próxima carga'}</dd></dl>
        <div class="acciones mt"><button class="btn btn-sm" data-act>Buscar actualización</button></div></div>
      <div class="panel" style="border-color:rgba(248,113,113,.35)"><h3 class="etiqueta err">Zona de peligro</h3><p class="txt2 pequeno">Elimina toda la información de este dispositivo. Haz un respaldo antes.</p><button class="btn btn-peligro btn-sm" data-borrar-todo>Borrar todos los datos</button></div>`;
    $('[data-exportar]').onclick = async e => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const data = await D.exportarTodo((i, n) => { $('#r-prog').textContent = `Empaquetando fotos ${i}/${n}…`; });
        const ahora = new Date(), nombre = `obra-control-respaldo-${C.hoyISO(ahora)}-${C.horaActual(ahora).replace(':', '')}.json`;
        descargar(new Blob([JSON.stringify(data)], { type: 'application/json' }), nombre);
        await D.put('meta', { clave: 'ultimoRespaldo', valor: ahora.toISOString() });
        await D.registrarActividad('respaldo', 'Respaldo descargado: ' + nombre);
        $('#r-prog').textContent = ''; toast('Respaldo descargado'); refrescar();
      } catch (err) { toast('Error al respaldar: ' + err.message, 'err'); b.disabled = false; }
    };
    $('#r-arch').onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      let data;
      try { data = JSON.parse(await file.text()); if (data.app !== 'OBRA CONTROL') throw new Error('formato'); }
      catch (_) { $('#r-info').innerHTML = '<div class="error-form">El archivo no es un respaldo válido de OBRA CONTROL.</div>'; return; }
      const d = data.datos;
      $('#r-info').innerHTML = `<div class="nota">Respaldo del ${fechaHora(data.exportado)}: ${(d.obras || []).length} obras, ${(d.jornadas || []).length} jornadas, ${(d.pagos || []).length} pagos, ${(d.bitacora || []).length} bitácoras, ${(d.fotos || []).length} fotos.</div>
        <div class="acciones mt"><button class="btn btn-primario" data-imp="combinar">Combinar</button><button class="btn btn-peligro" data-imp="reemplazar">Reemplazar todo</button></div>`;
      $$('[data-imp]').forEach(b => b.onclick = async () => {
        const modo = b.dataset.imp;
        if (modo === 'reemplazar' && !await confirmar('Reemplazar datos', 'Se borrará la información actual de este dispositivo y se reemplazará por el respaldo.', { textoOk: 'Reemplazar', peligro: true })) return;
        try {
          $('#r-info').innerHTML = '<div class="muted">Restaurando…</div>';
          const c = await D.importarTodo(data, modo);
          await D.registrarActividad('respaldo', 'Respaldo restaurado (' + modo + '): ' + c.jornadas + ' jornadas, ' + c.fotos + ' fotos');
          toast('Respaldo restaurado'); refrescar();
        } catch (err) { $('#r-info').innerHTML = `<div class="error-form">${esc(err.message)}</div>`; }
      });
    };
    $$('[data-csv]').forEach(b => b.onclick = async () => { const r = await OC.reports.exportarTabla(b.dataset.csv, S); descargar(r.blob, r.nombre); });
    $('[data-act]').onclick = async () => {
      if (!navigator.serviceWorker) return toast('Este navegador no soporta modo offline', 'warn');
      const reg = await navigator.serviceWorker.getRegistration(); if (!reg) return toast('Service worker no registrado', 'warn');
      await reg.update(); toast(reg.waiting || reg.installing ? 'Descargando nueva versión…' : 'Tienes la última versión');
    };
    $('[data-borrar-todo]').onclick = async () => {
      const t = await confirmar('Borrar todos los datos', 'Escribe <b>BORRAR</b> para confirmar. Esta acción no se puede deshacer.', { textoOk: 'Borrar todo', peligro: true, pedirMotivo: true, etiquetaMotivo: 'Confirmación' });
      if (t !== 'BORRAR') { if (t) toast('Texto de confirmación incorrecto', 'err'); return; }
      await D.borrarTodo(); await D.inicializar(); toast('Datos borrados. Se cargaron nuevamente las 3 obras iniciales.', 'warn'); refrescar();
    };
  };

  RUTAS.mas = async () => {
    const g = C.saldoGlobal(S.jornadas, S.pagos), act = S.obras.filter(o => o.estado === 'activa').length;
    const nf = S.bitacora.reduce((s, b) => s + (b.fotoIds || []).length, 0);
    vista().innerHTML = `<div class="menu-mas">
      <a href="#/obras" style="--mc:var(--amber)">${ic.obras.replace('<svg ', '<svg class="ic-g" ')}<div><b>Obras</b><small>Fichas, partidas, avances y fotos</small></div><span class="dato">${act} activas</span></a>
      <a href="#/finanzas" style="--mc:var(--bad)">${ic.finanzas.replace('<svg ', '<svg class="ic-g" ')}<div><b>Finanzas</b><small>Pagos, abonos y saldos</small></div><span class="dato">${C.clp(g.pendiente)}</span></a>
      <a href="#/informes" style="--mc:var(--laser)">${ic.informes.replace('<svg ', '<svg class="ic-g" ')}<div><b>Informes</b><small>PDF y CSV listos para enviar</small></div><span class="dato">5 tipos</span></a>
      <a href="#/respaldo" style="--mc:var(--ok)">${ic.respaldo.replace('<svg ', '<svg class="ic-g" ')}<div><b>Respaldo</b><small>Copias de seguridad y datos</small></div><span class="dato">${S.ultimoRespaldo ? fechaHora(S.ultimoRespaldo).slice(0, 5) : 'Nunca'}</span></a>
      <a href="#/bitacora" class="ancho" style="--mc:var(--violet)">${ic.camara.replace('<svg ', '<svg class="ic-g" ')}<div class="flex1"><b>Registro fotográfico</b><small>${S.bitacora.length} registros de bitácora</small></div><span class="dato" style="margin:0">${nf} fotos</span></a></div>`;
  };

  // ---------------- PWA ----------------
  let actualizacionPedida = false;
  function registrarSW() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('sw.js').then(reg => {
      $('#btn-act-despues').onclick = () => { $('#aviso-actualizacion').hidden = true; };
      const avisar = w => { $('#aviso-actualizacion').hidden = false; $('#btn-actualizar').onclick = () => { actualizacionPedida = true; w.postMessage({ tipo: 'SKIP_WAITING' }); }; };
      if (reg.waiting && navigator.serviceWorker.controller) avisar(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) avisar(w); });
      });
    }).catch(e => console.warn('SW no registrado', e));
    // Solo recargar cuando el usuario aceptó la actualización (no en la primera instalación)
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (actualizacionPedida) { actualizacionPedida = false; location.reload(); } });
  }
  function estadoRed() { $('#pill-red').hidden = navigator.onLine; $('#estado-red').textContent = (navigator.onLine ? '● EN LÍNEA' : '○ SIN CONEXIÓN') + ' · v' + APP_VERSION; }

  async function iniciar() {
    $('#modal-cerrar').onclick = () => modal.cerrar();
    $('#side-accion').onclick = abrirHoja;
    $('#hoja-capa').addEventListener('click', e => { if (e.target.id === 'hoja-capa') cerrarHoja(); });
    $('#modal-capa').addEventListener('click', e => { if (e.target.id === 'modal-capa') modal.cerrar(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#visor').hidden) $('.visor-cerrar').click(); else if (!$('#modal-capa').hidden) modal.cerrar(); else if (!$('#hoja-capa').hidden) cerrarHoja(); } });
    addEventListener('online', estadoRed); addEventListener('offline', estadoRed); estadoRed();
    try {
      const r = await D.inicializar(); S.persistente = r.persistente;
      await recargar();
    } catch (e) {
      vista().innerHTML = `<div class="error-form">No se pudo abrir la base de datos local: ${esc(e.message)}.<br>Si estás en modo incógnito, abre la app en una ventana normal.</div>`; return;
    }
    addEventListener('hashchange', render);
    await render();
    registrarSW();
    window.__OC_LISTO = true;
  }
  window.OC.app = { S, recargar, refrescar, version: APP_VERSION };
  iniciar();
})();
