/* OBRA CONTROL — interfaz (JavaScript puro) */
(function () {
  'use strict';
  const C = OC.core, D = OC.db;
  const APP_VERSION = '1.0.1';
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
  const ic = {
    inicio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z"/></svg>',
    asistencia: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/></svg>',
    bitacora: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h12l4 4v12H4z"/><path d="M8 12h8M8 16h5M15 4v5h5"/></svg>',
    finanzas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
    mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>',
    obras: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20h20M5 20V9l7-5 7 5v11M9 20v-6h6v6"/></svg>',
    informes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg>',
    respaldo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>',
  };
  const NAV = [
    { r: 'inicio', t: 'Inicio' }, { r: 'asistencia', t: 'Asistencia' }, { r: 'obras', t: 'Obras', lateral: true },
    { r: 'bitacora', t: 'Bitácora' }, { r: 'finanzas', t: 'Finanzas' }, { r: 'informes', t: 'Informes', lateral: true },
    { r: 'respaldo', t: 'Respaldo', lateral: true }, { r: 'mas', t: 'Más', inferior: true }
  ];
  function pintarNav(ruta) {
    const activa = { obra: 'obras', entrada: 'bitacora' }[ruta] || ruta;
    const enMas = ['obras', 'informes', 'respaldo'].includes(activa);
    $('#nav-lateral').innerHTML = NAV.filter(n => !n.inferior).map(n => `<a href="#/${n.r}" class="${n.r === activa ? 'activo' : ''}">${ic[n.r]}<span>${n.t}</span></a>`).join('');
    $('#nav-inferior').innerHTML = NAV.filter(n => !n.lateral).map(n => `<a href="#/${n.r}" class="${(n.r === activa || (n.r === 'mas' && enMas)) ? 'activo' : ''}">${ic[n.r]}<span>${n.t}</span></a>`).join('');
  }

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
  const TITULOS = { inicio: 'Panel', asistencia: 'Asistencia', obras: 'Obras', obra: 'Obra', bitacora: 'Bitácora de terreno', entrada: 'Registro de bitácora', finanzas: 'Control financiero', informes: 'Informes', respaldo: 'Respaldo y datos', mas: 'Más opciones' };
  async function render() {
    const partes = (location.hash || '#/inicio').replace(/^#\/?/, '').split('/');
    const ruta = RUTAS[partes[0]] ? partes[0] : 'inicio';
    liberarURLs();
    pintarNav(ruta);
    $('#titulo-vista').textContent = TITULOS[ruta] || 'OBRA CONTROL';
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
    const glob = C.saldoGlobal(S.jornadas, S.pagos);
    const activas = S.obras.filter(o => o.estado === 'activa');
    const acts = await D.ultimasActividades(10);
    const hayDatos = S.jornadas.length + S.pagos.length + S.bitacora.length > 0;
    const diasSinResp = S.ultimoRespaldo ? Math.floor((Date.now() - new Date(S.ultimoRespaldo)) / 86400000) : null;
    const avisoResp = hayDatos && (diasSinResp === null || diasSinResp >= 7)
      ? `<div class="nota mb" style="border-left-color:var(--acento)">${diasSinResp === null ? 'Aún no has hecho un respaldo.' : 'Último respaldo hace ' + diasSinResp + ' días.'} <a href="#/respaldo">Respaldar ahora</a></div>` : '';
    vista().innerHTML = `
      ${avisoResp}
      <section class="seccion">${tarjetaHoy(hoy)}</section>
      <section class="seccion">
        <div class="seccion-cab"><h2>Resumen · <span style="text-transform:capitalize">${esc(C.nombreMes(mes))}</span></h2></div>
        <div class="grid-kpi g5">
          <a class="kpi" href="#/asistencia" style="--c:var(--cian)"><div class="etq">Jornadas del mes</div><div class="val">${rMes.jornadas}</div><div class="sub">${C.formatoHoras(rMes.horas)} registradas</div></a>
          <a class="kpi" href="#/finanzas" style="--c:var(--acento)"><div class="etq">Devengado del mes</div><div class="val">${C.clp(rMes.devengado)}</div><div class="sub">Total histórico ${C.clp(glob.devengado)}</div></a>
          <a class="kpi" href="#/finanzas" style="--c:var(--verde)"><div class="etq">Recibido del mes</div><div class="val">${C.clp(rMes.recibido)}</div><div class="sub">Total histórico ${C.clp(glob.recibido)}</div></a>
          <a class="kpi" href="#/finanzas" style="--c:var(--rojo)"><div class="etq">Pendiente de pago</div><div class="val ${glob.pendiente > 0 ? 'err' : 'ok'}">${C.clp(glob.pendiente)}</div><div class="sub">${glob.aFavor > 0 ? 'Saldo a favor ' + C.clp(glob.aFavor) : 'Saldo acumulado total'}</div></a>
          <a class="kpi" href="#/obras" style="--c:var(--violeta)"><div class="etq">Obras activas</div><div class="val">${activas.length}</div><div class="sub">${activas.map(o => esc(o.codigo || o.nombre)).join(' · ') || '—'}</div></a>
        </div>
      </section>
      <div class="dos-col">
        <section class="seccion"><div class="seccion-cab"><h2>Calendario del mes</h2><a class="btn btn-sm" href="#/asistencia">Ver asistencia</a></div>
          <div class="panel">${calendarioMes(mes, true)}</div></section>
        <section class="seccion"><div class="seccion-cab"><h2>Últimas actividades</h2></div>
          <div class="panel">${acts.length ? acts.map(a => `<div class="actividad"><div class="ic">${iconoAct(a.tipo)}</div><div class="t">${esc(a.texto)}<div class="cuando">${hace(a.ts)}</div></div></div>`).join('') : '<div class="muted">Sin actividad todavía.</div>'}</div></section>
      </div>`;
    montarHoy(); montarCalendario(true);
  };
  function iconoAct(t) { return { jornada: '◷', pago: '$', bitacora: '✎', obra: '⌂', sistema: '⚙', respaldo: '⛁', tarifa: '%' }[t] || '•'; }

  function tarjetaHoy(hoy) {
    const j = jornadaDe(hoy);
    if (hoy < C.FECHA_INICIO) return `<div class="hoy-card"><div class="fecha">${esc(C.fechaLarga(hoy))}</div><div class="estado">El historial comienza el ${C.fechaCorta(C.FECHA_INICIO)}</div></div>`;
    if (!j) return `<div class="hoy-card"><div class="fecha">Hoy · ${esc(C.fechaLarga(hoy))}</div><div class="estado">Sin jornada registrada</div>
      <div class="acciones"><button class="btn btn-primario" data-hoy="entrada">▶ Marcar entrada</button><button class="btn" data-hoy="completa">Registrar jornada completa</button></div></div>`;
    return `<div class="hoy-card"><div class="fecha">Hoy · ${esc(C.fechaLarga(hoy))}</div>
      <div class="estado">${j.salida ? 'Jornada cerrada' : 'Jornada en curso'} <span class="chip warn">${C.clp(j.tarifa)}</span></div>
      <div class="flex wrap mb">${j.obraIds.map(tagObra).join('')}</div>
      <div class="reloj"><div><small>Entrada</small><b>${esc(j.entrada || '--:--')}</b></div><div><small>Salida</small><b>${esc(j.salida || '--:--')}</b></div><div><small>Horas</small><b>${j.horas != null ? C.formatoHoras(j.horas) : '—'}</b></div></div>
      <div class="acciones">${!j.salida ? '<button class="btn btn-primario" data-hoy="salida">■ Marcar salida</button>' : ''}
        <button class="btn" data-hoy="agregar">+ Agregar obra visitada</button><button class="btn" data-hoy="ver">Ver / corregir</button></div></div>`;
  }
  function montarHoy() {
    $$('[data-hoy]').forEach(b => b.onclick = async () => {
      const hoy = C.hoyISO(), j = jornadaDe(hoy), acc = b.dataset.hoy;
      if (acc === 'entrada') formJornada(null, { fecha: hoy, entrada: C.horaActual(), rapido: true });
      if (acc === 'completa') formJornada(null, { fecha: hoy });
      if (acc === 'ver') detalleJornada(j.id);
      if (acc === 'agregar') formAgregarObra(j);
      if (acc === 'salida') {
        await guardarJornada({ ...j, salida: C.horaActual() }, j, 'Registro de hora de salida', true);
        toast('Salida registrada a las ' + C.horaActual()); refrescar();
      }
    });
  }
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
    let h = `<div class="${navegable ? 'navperiodo' : 'flex mb'}">${navegable ? `<button class="btn btn-sm" data-cal="-1">‹</button>` : ''}<div class="lbl">${esc(C.nombreMes(ym))}</div>${navegable ? `<button class="btn btn-sm" data-cal="1">›</button>` : ''}</div><div class="cal" data-ym="${ym}">`;
    h += ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'].map(d => `<div class="dn">${d}</div>`).join('');
    for (let i = 0; i < off; i++) h += '<div class="d fuera"></div>';
    for (let d = 1; d <= dias; d++) {
      const f = ym + '-' + String(d).padStart(2, '0'), j = jornadaDe(f);
      const pa = j && j.tarifaTipo === 'puenteAlto';
      const cls = ['d', f === hoy ? 'hoy' : '', j ? 'trab' : '', pa ? 'pa' : '', f < C.FECHA_INICIO ? 'pre' : ''].join(' ');
      h += `<button class="${cls}" data-dia="${f}" ${f < C.FECHA_INICIO ? 'disabled' : ''} title="${esc(C.fechaLarga(f))}">${d}${j ? `<span class="pt">${Math.round(j.tarifa / 1000)}k</span>` : ''}</button>`;
    }
    h += `</div><div class="leyenda"><span style="--lc:rgba(245,179,1,.6)">Tarifa general</span><span style="--lc:rgba(34,211,238,.6)">Solo Puente Alto</span><span style="--lc:var(--cian)">Hoy</span></div>`;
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
    let cuerpo = '', etiqueta = '', desde, hasta;
    if (st.modo === 'dia') { desde = hasta = st.fecha; etiqueta = C.fechaLarga(st.fecha); }
    if (st.modo === 'semana') { desde = C.inicioSemana(st.fecha); hasta = C.finSemana(st.fecha); etiqueta = 'Semana ' + C.fechaCorta(desde) + ' al ' + C.fechaCorta(hasta); }
    if (st.modo === 'mes') { const ym = C.mesDe(st.fecha); desde = C.inicioMes(ym); hasta = C.finMes(ym); etiqueta = C.nombreMes(ym); }
    const r = C.resumenFinanciero(S.jornadas, S.pagos, desde, hasta);
    const js = S.jornadas.filter(j => !j.anulada && j.fecha >= desde && j.fecha <= hasta);
    const anuladas = S.jornadas.filter(j => j.anulada && j.fecha >= desde && j.fecha <= hasta);

    if (st.modo === 'dia') {
      const j = jornadaDe(st.fecha);
      cuerpo = j ? `<div class="lista">${itemJornada(j)}</div>` : `<div class="vacio">Sin jornada registrada este día.<div class="mt"><button class="btn btn-primario" data-nueva="${st.fecha}" ${st.fecha < C.FECHA_INICIO ? 'disabled' : ''}>+ Registrar jornada</button></div></div>`;
    } else if (st.modo === 'semana') {
      let filas = '';
      for (let i = 0; i < 7; i++) {
        const f = C.sumarDias(desde, i), j = jornadaDe(f);
        filas += j ? itemJornada(j) : `<button class="item" data-nueva="${f}" ${f < C.FECHA_INICIO ? 'disabled style="opacity:.4"' : ''}>${bloqueFecha(f)}<div class="cuerpo"><div class="tit muted">Sin registro</div><div class="meta">${f < C.FECHA_INICIO ? 'Antes del inicio del historial' : 'Toque para registrar'}</div></div></button>`;
      }
      cuerpo = `<div class="lista">${filas}</div>`;
    } else {
      cuerpo = `<div class="panel mb">${calendarioMes(C.mesDe(st.fecha), false)}</div>` +
        (js.length ? `<div class="lista">${js.map(itemJornada).join('')}</div>` : '<div class="vacio">Sin jornadas en este mes.</div>');
    }
    vista().innerHTML = `
      <div class="seccion-cab"><div class="tabs" style="flex:1;margin:0">${['dia', 'semana', 'mes'].map(m => `<button data-modo="${m}" class="${st.modo === m ? 'activo' : ''}">${{ dia: 'Día', semana: 'Semana', mes: 'Mes' }[m]}</button>`).join('')}</div>
        <button class="btn btn-primario" data-nueva="">+ Jornada</button></div>
      <div class="navperiodo mt"><button class="btn btn-sm" data-mov="-1" aria-label="Anterior">‹</button><div class="lbl">${esc(etiqueta)}</div><button class="btn btn-sm" data-mov="1" aria-label="Siguiente">›</button>
        ${st.modo === 'dia' ? `<input type="date" class="ctrl" style="width:auto" id="asis-fecha" value="${st.fecha}" min="${C.FECHA_INICIO}">` : `<button class="btn btn-sm" data-mov="0">Hoy</button>`}</div>
      <div class="grid-kpi mb"><div class="kpi" style="--c:var(--cian)"><div class="etq">Jornadas</div><div class="val">${r.jornadas}</div></div>
        <div class="kpi" style="--c:var(--violeta)"><div class="etq">Horas</div><div class="val">${C.formatoHoras(r.horas)}</div></div>
        <div class="kpi" style="--c:var(--acento)"><div class="etq">Valorizado</div><div class="val">${C.clp(r.devengado)}</div></div></div>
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
  function bloqueFecha(f) { const d = C.parseISO(f); return `<div class="fecha-bloque"><b>${d.getDate()}</b><small>${C.diaSemanaCorto(f)}</small></div>`; }
  function itemJornada(j) {
    return `<button class="item" data-jornada="${j.id}" ${j.anulada ? 'style="opacity:.55"' : ''}>${bloqueFecha(j.fecha)}
      <div class="cuerpo"><div class="tit">${j.obraIds.map(tagObra).join('')}${j.anulada ? '<span class="chip err">Anulada</span>' : ''}${(j.historial || []).some(h => h.tipo === 'correccion') ? '<span class="chip info">Corregida</span>' : ''}</div>
      <div class="meta mono">${esc(j.entrada || '--:--')} → ${esc(j.salida || '--:--')} · ${j.horas != null ? C.formatoHoras(j.horas) : 'en curso'}${j.observaciones ? ' · ' + esc(j.observaciones.slice(0, 60)) : ''}</div></div>
      <div class="der"><div class="monto">${C.clp(j.tarifa)}</div><div class="meta">${esc(j.regla)}</div></div></button>`;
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
    return { visitas, bits, partidas, avance, pendAbiertos, ultima: visitas[0] ? visitas[0].fecha : null };
  }
  const chipEstado = e => `<span class="chip ${{ activa: 'ok', pausada: 'warn', cerrada: 'mut' }[e] || ''}">${esc(e)}</span>`;
  RUTAS.obras = async () => {
    vista().innerHTML = `<div class="seccion-cab"><h2>${S.obras.length} obras registradas</h2><button class="btn btn-primario" data-nueva-obra>+ Nueva obra</button></div>
      <div class="lista">${S.obras.map(o => {
        const s = statsObra(o);
        return `<a class="item" href="#/obra/${o.id}" style="text-decoration:none;border-left:3px solid ${esc(o.color || '#22d3ee')}">
          <div class="cuerpo"><div class="tit">${esc(o.nombre)} ${chipEstado(o.estado)} <span class="chip">${o.tipoTarifa === 'puenteAlto' ? 'Tarifa P. Alto' : 'Tarifa general'}</span></div>
          <div class="meta">${esc(o.descripcion || '')}</div><div class="meta">${esc(o.direccion || '')}${o.comuna ? ', ' + esc(o.comuna) : ''}${o.responsable ? ' · Resp.: ' + esc(o.responsable) : ''}</div>
          ${s.avance != null ? `<div class="flex mt"><div class="progreso flex1"><i style="width:${s.avance}%"></i></div><span class="mono pequeno">${s.avance}%</span></div>` : ''}</div>
          <div class="der"><div class="monto">${s.visitas.length}</div><div class="meta">visitas</div>${s.pendAbiertos ? `<div class="chip warn mt">${s.pendAbiertos} pend.</div>` : ''}</div></a>`;
      }).join('')}</div>`;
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
    if (!o) { vista().innerHTML = '<div class="vacio">Obra no encontrada. <a href="#/obras">Volver</a></div>'; return; }
    $('#titulo-vista').textContent = o.nombre;
    const s = statsObra(o), tab = UI.obraTab;
    const devengado = s.visitas.reduce((a, j) => a + j.tarifa, 0);
    let cont = '';
    if (tab === 'resumen') {
      cont = `<div class="panel"><dl class="kv"><dt>Descripción</dt><dd>${esc(o.descripcion || '—')}</dd><dt>Dirección</dt><dd>${esc(o.direccion || '—')}</dd><dt>Comuna</dt><dd>${esc(o.comuna || '—')}</dd>
        <dt>Responsable</dt><dd>${esc(o.responsable || '—')}</dd><dt>Inicio</dt><dd class="mono">${C.fechaCorta(o.fechaInicio) || '—'}</dd>${o.fechaCierre ? `<dt>Cierre</dt><dd class="mono">${C.fechaCorta(o.fechaCierre)}</dd>` : ''}
        <dt>Tarifa</dt><dd>${o.tipoTarifa === 'puenteAlto' ? 'Puente Alto' : 'General'}</dd>${o.observaciones ? `<dt>Obs.</dt><dd>${nl(o.observaciones)}</dd>` : ''}</dl></div>
        <div class="grid-kpi mt"><div class="kpi" style="--c:var(--cian)"><div class="etq">Visitas</div><div class="val">${s.visitas.length}</div><div class="sub">Última: ${s.ultima ? C.fechaCorta(s.ultima) : '—'}</div></div>
        <div class="kpi" style="--c:var(--verde)"><div class="etq">Avance partidas</div><div class="val">${s.avance != null ? s.avance + '%' : '—'}</div><div class="sub">${s.partidas.filter(p => p.estado === 'ejecutada').length}/${s.partidas.length} ejecutadas</div></div>
        <div class="kpi" style="--c:var(--acento)"><div class="etq">Jornadas valorizadas</div><div class="val">${C.clp(devengado)}</div><div class="sub">Incluye días compartidos con otras obras</div></div></div>`;
    } else if (tab === 'partidas') {
      const grupos = { pendiente: [], 'en ejecución': [], ejecutada: [] };
      s.partidas.forEach(p => (grupos[p.estado] || grupos.pendiente).push(p));
      cont = `<div class="acciones mb"><button class="btn btn-primario" data-partida="">+ Partida</button></div>` + (s.partidas.length ? Object.entries(grupos).filter(([, l]) => l.length).map(([k, l]) => `<h3 class="etiqueta mt">${esc(k)} (${l.length})</h3><div class="lista">${l.map(p => `<button class="item" data-partida="${p.id}"><div class="cuerpo"><div class="tit">${esc(p.nombre)} <span class="chip ${{ ejecutada: 'ok', 'en ejecución': 'warn' }[p.estado] || 'mut'}">${esc(p.estado)}</span></div>
          ${p.cantidad ? `<div class="meta mono">${esc(p.cantidad)} ${esc(p.unidad || '')}</div>` : ''}${p.obs ? `<div class="meta">${esc(p.obs)}</div>` : ''}<div class="flex mt"><div class="progreso flex1"><i style="width:${Number(p.avance) || 0}%"></i></div><span class="mono pequeno">${Number(p.avance) || 0}%</span></div></div></button>`).join('')}</div>`).join('') : '<div class="vacio">Sin partidas. Agrega las partidas de la obra para controlar su avance.</div>');
    } else if (tab === 'avances') {
      const avs = (o.avances || []).slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
      cont = `<div class="acciones mb"><button class="btn btn-primario" data-avance>+ Avance / observación</button></div>` + (avs.length ? `<div class="historial">${avs.map(a => `<div class="h"><div class="cuando">${C.fechaCorta(a.fecha)}${a.porcentaje != null && a.porcentaje !== '' ? ' · avance ' + a.porcentaje + '%' : ''}</div><div>${nl(a.texto)}</div><button class="btn btn-sm mt" data-borrar-avance="${a.id}">Eliminar</button></div>`).join('')}</div>` : '<div class="vacio">Sin avances registrados.</div>');
    } else if (tab === 'visitas') {
      cont = s.visitas.length ? `<div class="lista">${s.visitas.map(itemJornada).join('')}</div>` : '<div class="vacio">Sin visitas registradas.</div>';
    } else if (tab === 'bitacora') {
      cont = `<div class="acciones mb"><a class="btn btn-primario" href="#/entrada/nueva?obra=${o.id}">+ Registro de bitácora</a></div>` + (s.bits.length ? `<div class="lista">${(await Promise.all(s.bits.map(itemBitacora))).join('')}</div>` : '<div class="vacio">Sin registros de bitácora.</div>');
    }
    vista().innerHTML = `<div class="seccion-cab"><div><a href="#/obras" class="pequeno">‹ Obras</a><div class="flex mt"><h2 style="font-size:20px;text-transform:none;color:var(--txt)">${esc(o.nombre)}</h2>${chipEstado(o.estado)}</div></div>
      <div class="acciones"><button class="btn" data-editar-obra>Editar</button>${o.estado === 'cerrada' ? '<button class="btn btn-ok" data-reabrir>Reabrir</button>' : '<button class="btn btn-peligro" data-cerrar-obra>Cerrar obra</button>'}</div></div>
      <div class="tabs">${['resumen', 'partidas', 'avances', 'visitas', 'bitacora'].map(t => `<button data-tab="${t}" class="${tab === t ? 'activo' : ''}">${{ resumen: 'Resumen', partidas: 'Partidas', avances: 'Avances', visitas: 'Visitas', bitacora: 'Bitácora' }[t]}</button>`).join('')}</div>${cont}`;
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
    montarItemsBitacora();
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
    const fotos = (b.fotoIds || []).length;
    let thumbs = '';
    if (fotos) {
      const primeras = await Promise.all(b.fotoIds.slice(0, 4).map(id => D.get('fotos', id)));
      thumbs = `<div class="thumbs">${primeras.filter(Boolean).map(f => `<img src="${urlObjeto(f.miniatura || f.blob)}" alt="">`).join('')}${fotos > 4 ? `<div class="mas">+${fotos - 4}</div>` : ''}</div>`;
    }
    const resumen = [b.actividades, b.mediciones, b.entregas].filter(Boolean).join(' · ');
    return `<a class="item" href="#/entrada/${b.id}" style="text-decoration:none">${bloqueFecha(b.fecha)}<div class="cuerpo">
      <div class="tit">${tagObra(b.obraId)}${b.problemas ? '<span class="chip err">Problema</span>' : ''}${b.pendientes ? `<span class="chip ${b.pendienteResuelto ? 'ok' : 'warn'}">${b.pendienteResuelto ? 'Pend. resuelto' : 'Pendiente'}</span>` : ''}${fotos ? `<span class="chip info">${fotos} foto${fotos > 1 ? 's' : ''}</span>` : ''}</div>
      <div class="meta">${esc(resumen.slice(0, 140)) || '<span class="muted">Sin detalle</span>'}</div>${thumbs}</div></a>`;
  }
  function montarItemsBitacora() {}
  RUTAS.bitacora = async () => {
    const lista = S.bitacora.filter(b => !UI.bitFiltro || b.obraId === UI.bitFiltro);
    vista().innerHTML = `<div class="seccion-cab"><select class="ctrl" id="bit-filtro" style="width:auto;flex:1;max-width:280px"><option value="">Todas las obras</option>${S.obras.map(o => `<option value="${o.id}" ${UI.bitFiltro === o.id ? 'selected' : ''}>${esc(o.nombre)}</option>`).join('')}</select>
      <a class="btn btn-primario" href="#/entrada/nueva">+ Registro</a></div>
      ${lista.length ? `<div class="lista">${(await Promise.all(lista.map(itemBitacora))).join('')}</div>` : '<div class="vacio">Sin registros de bitácora. Crea el primero con fotografías desde el terreno.</div>'}`;
    $('#bit-filtro').onchange = e => { UI.bitFiltro = e.target.value; render(); };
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
    const j = jornadaDe(b.fecha);
    const sec = (t, v) => v ? `<div class="bit-sec"><h4>${t}</h4><p>${esc(v)}</p></div>` : '';
    vista().innerHTML = `<div class="seccion-cab"><div><a href="#/bitacora" class="pequeno">‹ Bitácora</a><div class="flex mt wrap">${tagObra(b.obraId)}<b>${esc(C.fechaLarga(b.fecha))}</b></div></div>
      <div class="acciones"><a class="btn" href="#/entrada/${b.id}?editar=1">Editar</a><button class="btn btn-peligro" data-borrar>Eliminar</button></div></div>
      ${!j ? '<div class="nota mb" style="border-left-color:var(--acento)">No hay jornada registrada para este día. <button class="btn btn-sm" data-reg-jornada>Registrar jornada</button></div>' : ''}
      <div class="panel">${sec('Actividades realizadas', b.actividades)}${sec('Trabajos entregados a maestros', b.entregas)}${sec('Mediciones y replanteos', b.mediciones)}${sec('Problemas detectados', b.problemas)}
        ${b.pendientes ? `<div class="bit-sec"><h4>Pendientes</h4><p>${esc(b.pendientes)}</p><label class="flex mt pequeno" style="cursor:pointer"><input type="checkbox" id="pend-res" ${b.pendienteResuelto ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--verde)"> Pendiente resuelto</label></div>` : ''}
        ${!b.actividades && !b.entregas && !b.mediciones && !b.problemas && !b.pendientes ? '<div class="muted">Sin texto registrado.</div>' : ''}</div>
      <div class="seccion mt"><div class="seccion-cab"><h3>Registro fotográfico (${fotos.length})</h3></div>
        ${fotos.length ? `<div class="fotos-grid">${fotos.map(f => `<div class="foto"><img src="${urlObjeto(f.miniatura || f.blob)}" data-ver="${f.id}" alt="${esc(f.descripcion || 'Fotografía')}"><div class="pie">${esc(f.descripcion || C.fechaCorta(f.fecha))}</div></div>`).join('')}</div>` : '<div class="vacio">Sin fotografías.</div>'}</div>
      ${(b.historial || []).length > 1 ? `<details class="mt"><summary class="muted pequeno">Historial de cambios (${b.historial.length})</summary><div class="historial mt">${b.historial.slice().reverse().map(h => `<div class="h"><div class="cuando">${fechaHora(h.ts)}</div><div>${esc(h.motivo)}</div>${h.cambios ? `<ul>${h.cambios.map(c => `<li>${esc(c.campo)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</div></details>` : ''}
      <p class="muted pequeno mt">Creado ${fechaHora(b.creada)}${b.actualizada !== b.creada ? ' · editado ' + fechaHora(b.actualizada) : ''}</p>`;
    $$('[data-ver]').forEach(im => im.onclick = () => verFoto(fotos.find(f => f.id === im.dataset.ver)));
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
  function verFoto(f) {
    if (!f) return;
    const v = $('#visor'), u = URL.createObjectURL(f.blob);
    $('img', v).src = u; $('.visor-pie', v).textContent = [f.descripcion, C.fechaCorta(f.fecha), nombreObra(f.obraId), f.ancho + '×' + f.alto + ' px'].filter(Boolean).join(' · ');
    v.hidden = false;
    const cerrar = () => { v.hidden = true; $('img', v).src = ''; URL.revokeObjectURL(u); };
    $('.visor-cerrar', v).onclick = cerrar; v.onclick = e => { if (e.target === v) cerrar(); };
  }

  async function formBitacora(b, pre = {}) {
    const x = b || { fecha: pre.fecha || C.hoyISO(), obraId: pre.obraId || (jornadaDe(C.hoyISO()) || {}).obraIds?.[0] || '', actividades: '', entregas: '', mediciones: '', problemas: '', pendientes: '', fotoIds: [] };
    const existentes = (await Promise.all((x.fotoIds || []).map(id => D.get('fotos', id)))).filter(Boolean);
    const eliminar = new Set();
    const nuevas = []; // {tmpId, blob, miniatura, ...}
    const obras = S.obras.filter(o => o.estado !== 'cerrada' || o.id === x.obraId);
    vista().innerHTML = `<div class="seccion-cab"><div><a href="${b ? '#/entrada/' + b.id : '#/bitacora'}" class="pequeno">‹ ${b ? 'Volver al registro' : 'Bitácora'}</a><h2 class="mt" style="font-size:18px;text-transform:none;color:var(--txt)">${b ? 'Editar registro' : 'Nuevo registro de bitácora'}</h2></div></div>
      <form class="form panel" id="f-bit" novalidate>
        <div class="fila"><div class="campo"><label for="b-f">Fecha</label><input type="date" id="b-f" value="${esc(x.fecha)}" min="${C.FECHA_INICIO}"></div>
          <div class="campo"><label for="b-o">Obra *</label><select id="b-o"><option value="">Seleccione…</option>${obras.map(o => `<option value="${o.id}" ${x.obraId === o.id ? 'selected' : ''}>${esc(o.nombre)}</option>`).join('')}</select></div></div>
        <div class="campo"><label for="b-act">Actividades realizadas</label><textarea id="b-act">${esc(x.actividades)}</textarea></div>
        <div class="campo"><label for="b-ent">Trabajos entregados a maestros</label><textarea id="b-ent" placeholder="Ej: Ejes de soleras entregados a maestro Juan, tramo A-B">${esc(x.entregas)}</textarea></div>
        <div class="campo"><label for="b-med">Mediciones y replanteos</label><textarea id="b-med" placeholder="Ej: Replanteo de 45 ml de solera, cotas de piso terminado NPT…">${esc(x.mediciones)}</textarea></div>
        <div class="campo"><label for="b-pro">Problemas detectados</label><textarea id="b-pro">${esc(x.problemas)}</textarea></div>
        <div class="campo"><label for="b-pen">Pendientes</label><textarea id="b-pen">${esc(x.pendientes)}</textarea></div>
        <div><span class="etiqueta">Fotografías</span>
          <div class="subir-fotos"><label class="btn btn-primario">📷 Tomar foto<input type="file" accept="image/*" capture="environment" id="b-cam"></label>
            <label class="btn">🖼 Galería<input type="file" accept="image/*" multiple id="b-gal"></label></div>
          <div id="b-proc" class="pequeno muted mt"></div><div class="fotos-grid mt" id="b-fotos"></div></div>
        ${b ? '<div class="campo"><label for="b-mot">Motivo de la edición (opcional)</label><input id="b-mot"></div>' : ''}
        <div id="b-err"></div>
        <div class="acciones der"><a class="btn" href="${b ? '#/entrada/' + b.id : '#/bitacora'}">Cancelar</a><button class="btn btn-primario" type="submit" id="b-guardar">Guardar registro</button></div>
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
    let cont = '';
    if (tab === 'resumen') {
      const sem = C.resumenPeriodos(S.jornadas, S.pagos, 'semana'), mes = C.resumenPeriodos(S.jornadas, S.pagos, 'mes');
      const tabla = (filas, etq) => filas.length ? `<div class="tabla-wrap"><table class="tabla"><thead><tr><th>${etq}</th><th class="n">Jorn.</th><th class="n">Devengado</th><th class="n">Recibido</th><th class="n">Diferencia</th></tr></thead><tbody>
        ${filas.map(r => `<tr><td style="text-transform:capitalize">${etq === 'Semana' ? r.desde.slice(8) + '/' + r.desde.slice(5, 7) + '–' + r.hasta.slice(8) + '/' + r.hasta.slice(5, 7) : esc(C.nombreMes(r.clave))}</td><td class="n">${r.jornadas}</td><td class="n">${C.clp(r.devengado)}</td><td class="n">${C.clp(r.recibido)}</td><td class="n ${r.diferencia > 0 ? 'err' : 'ok'}">${C.clp(r.diferencia)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="vacio">Sin movimientos.</div>';
      cont = `<div class="seccion"><div class="seccion-cab"><h3>Resumen mensual</h3></div>${tabla(mes, 'Mes')}</div><div class="seccion"><div class="seccion-cab"><h3>Resumen semanal (lun–dom)</h3></div>${tabla(sem, 'Semana')}</div>
        <p class="muted pequeno">La diferencia por período compara lo devengado con los pagos recibidos con fecha dentro de ese período. El saldo pendiente real es el acumulado total.</p>`;
    } else if (tab === 'jornadas') {
      const asig = C.asignarPagos(S.jornadas, S.pagos).porJornada;
      const js = S.jornadas.filter(j => !j.anulada);
      cont = js.length ? `<div class="lista">${js.map(j => { const a = asig[j.id]; return `<button class="item" data-jornada="${j.id}">${bloqueFecha(j.fecha)}<div class="cuerpo"><div class="tit">${j.obraIds.map(tagObra).join('')}</div><div class="meta">${esc(j.regla)}${a.estado === 'parcial' ? ' · cubierto ' + C.clp(a.pagado) + ', falta ' + C.clp(a.pendiente) : ''}</div></div>
        <div class="der"><div class="monto">${C.clp(j.tarifa)}</div><span class="chip ${{ pagada: 'ok', parcial: 'warn', pendiente: 'err' }[a.estado]}">${a.estado}</span></div></button>`; }).join('')}</div>
        <div class="panel mt flex"><b class="flex1">Total ${js.length} jornadas</b><span class="mono">${C.clp(g.devengado)}</span></div>
        <p class="muted pequeno mt">Los pagos se aplican a las jornadas más antiguas primero para indicar qué días están cubiertos.</p>` : '<div class="vacio">Sin jornadas registradas.</div>';
    } else if (tab === 'pagos') {
      const ps = S.pagos;
      cont = `<div class="acciones mb"><button class="btn btn-primario" data-pago="">+ Registrar pago / abono</button></div>` + (ps.length ? `<div class="lista">${ps.map(p => `<button class="item" data-pago="${p.id}" ${p.anulado ? 'style="opacity:.5"' : ''}>${bloqueFecha(p.fecha)}<div class="cuerpo"><div class="tit">${esc(p.medio)} ${p.tipo === 'abono' ? '<span class="chip warn">Abono parcial</span>' : '<span class="chip ok">Pago</span>'}${p.anulado ? '<span class="chip err">Anulado</span>' : ''}</div>
        <div class="meta">${esc([p.periodo, p.observacion].filter(Boolean).join(' · ')) || '&nbsp;'}</div></div><div class="der"><div class="monto ok">${C.clp(p.monto)}</div></div></button>`).join('')}</div>` : '<div class="vacio">Sin pagos registrados.</div>');
    } else if (tab === 'tarifas') {
      const vig = C.tarifaVigente(S.tarifas, C.hoyISO());
      cont = `<div class="nota mb">Cada jornada guarda la tarifa con que fue registrada. Una nueva tarifa solo se aplica a jornadas con fecha igual o posterior a su vigencia; las ya registradas no cambian.</div>
        <div class="tabla-wrap"><table class="tabla"><thead><tr><th>Vigente desde</th><th class="n">Solo Puente Alto</th><th class="n">Otras obras</th><th>Nota</th></tr></thead><tbody>
        ${S.tarifas.slice().reverse().map(t => `<tr><td class="mono">${C.fechaCorta(t.desde)} ${vig && vig.id === t.id ? '<span class="chip ok">vigente</span>' : ''}</td><td class="n">${C.clp(t.puenteAlto)}</td><td class="n">${C.clp(t.general)}</td><td class="pequeno">${esc(t.nota || '')}</td></tr>`).join('')}</tbody></table></div>
        <div class="acciones mt"><button class="btn" data-nueva-tarifa>+ Nueva tarifa</button></div>`;
    }
    vista().innerHTML = `<div class="grid-kpi mb">
        <div class="kpi" style="--c:var(--acento)"><div class="etq">Total devengado</div><div class="val">${C.clp(g.devengado)}</div><div class="sub">${S.jornadas.filter(j => !j.anulada).length} jornadas</div></div>
        <div class="kpi" style="--c:var(--verde)"><div class="etq">Total recibido</div><div class="val">${C.clp(g.recibido)}</div><div class="sub">${S.pagos.filter(p => !p.anulado).length} pagos</div></div>
        <div class="kpi ${g.aFavor ? '' : ''}" style="--c:var(--rojo)"><div class="etq">${g.aFavor ? 'Saldo a favor' : 'Saldo pendiente'}</div><div class="val ${g.pendiente ? 'err' : 'ok'}">${C.clp(g.aFavor || g.pendiente)}</div><div class="sub">${g.aFavor ? 'Pagado por adelantado' : 'Por cobrar'}</div></div></div>
      <div class="flex mb"><div class="tabs flex1" style="margin:0">${['resumen', 'jornadas', 'pagos', 'tarifas'].map(t => `<button data-ftab="${t}" class="${tab === t ? 'activo' : ''}">${{ resumen: 'Resumen', jornadas: 'Jornadas', pagos: 'Pagos', tarifas: 'Tarifas' }[t]}</button>`).join('')}</div></div>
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
  RUTAS.informes = async () => {
    const hoy = C.hoyISO(), mes = C.mesDe(hoy);
    const st = UI.inf || (UI.inf = { tipo: 'asistencia', desde: C.FECHA_INICIO, hasta: hoy, obra: '' });
    vista().innerHTML = `<div class="panel form">
        <div class="campo"><label for="i-tipo">Tipo de informe</label><select id="i-tipo">${OC.reports.TIPOS.map(t => `<option value="${t.id}" ${st.tipo === t.id ? 'selected' : ''}>${esc(t.nombre)}</option>`).join('')}</select></div>
        <div class="fila"><div class="campo"><label for="i-d">Desde</label><input type="date" id="i-d" value="${st.desde}"></div><div class="campo"><label for="i-h">Hasta</label><input type="date" id="i-h" value="${st.hasta}"></div></div>
        <div class="acciones">${[['semana', 'Esta semana'], ['mes', 'Este mes'], ['mesant', 'Mes anterior'], ['todo', 'Todo']].map(([k, t]) => `<button class="btn btn-sm" data-rango="${k}">${t}</button>`).join('')}</div>
        <div class="campo"><label for="i-o">Obra</label><select id="i-o"><option value="">Todas las obras</option>${S.obras.map(o => `<option value="${o.id}" ${st.obra === o.id ? 'selected' : ''}>${esc(o.nombre)}</option>`).join('')}</select><div class="ayuda" id="i-ayuda"></div></div>
        <div class="acciones"><button class="btn btn-primario" data-exp="pdf">⇩ Exportar PDF</button><button class="btn" data-exp="csv">⇩ Exportar CSV</button></div>
      </div><div class="seccion mt"><div class="seccion-cab"><h3>Vista previa</h3><span class="muted pequeno" id="i-cuenta"></span></div><div id="i-prev"></div></div>`;
    const leer = () => { st.tipo = $('#i-tipo').value; st.desde = $('#i-d').value; st.hasta = $('#i-h').value; st.obra = $('#i-o').value; return st; };
    const prev = async () => {
      leer();
      const tipo = OC.reports.TIPOS.find(t => t.id === st.tipo);
      $('#i-ayuda').textContent = tipo.requiereObra ? 'Este informe requiere seleccionar una obra.' : '';
      if (st.desde > st.hasta) { $('#i-prev').innerHTML = '<div class="error-form">La fecha "desde" es posterior a "hasta".</div>'; return; }
      if (tipo.requiereObra && !st.obra) { $('#i-prev').innerHTML = '<div class="vacio">Seleccione una obra.</div>'; $('#i-cuenta').textContent = ''; return; }
      const inf = await OC.reports.generar(st, S);
      $('#i-cuenta').textContent = inf.filas.length + ' fila(s)';
      $('#i-prev').innerHTML = (inf.resumen ? `<div class="grid-kpi mb">${inf.resumen.map(r => `<div class="kpi"><div class="etq">${esc(r[0])}</div><div class="val" style="font-size:18px">${esc(r[1])}</div></div>`).join('')}</div>` : '') +
        (inf.filas.length ? `<div class="tabla-wrap"><table class="tabla"><thead><tr>${inf.columnas.map(c => `<th class="${c.num ? 'n' : ''}">${esc(c.titulo)}</th>`).join('')}</tr></thead><tbody>${inf.filas.slice(0, 200).map(f => `<tr>${inf.columnas.map(c => `<td class="${c.num ? 'n' : ''}">${esc(OC.reports.valorCelda(c, f))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${inf.filas.length > 200 ? '<p class="muted pequeno">Mostrando 200 filas; la exportación incluye todas.</p>' : ''}` : '<div class="vacio">Sin datos para los filtros seleccionados.</div>');
    };
    ['#i-tipo', '#i-d', '#i-h', '#i-o'].forEach(s => $(s).onchange = prev);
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
      b.disabled = true; const txt = b.textContent; b.textContent = 'Generando…';
      try {
        const r = b.dataset.exp === 'pdf' ? await OC.reports.exportarPDF(st, S) : await OC.reports.exportarCSV(st, S);
        descargar(r.blob, r.nombre); toast('Informe generado: ' + r.nombre);
      } catch (e) { console.error(e); toast('Error al generar: ' + e.message, 'err', 6000); }
      finally { b.disabled = false; b.textContent = txt; }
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
        <div class="kpi" style="--c:${S.persistente ? 'var(--verde)' : 'var(--acento)'}"><div class="etq">Almacenamiento</div><div class="val" style="font-size:17px">${S.persistente ? 'Persistente' : 'Estándar'}</div><div class="sub">${S.persistente ? 'El sistema no borrará los datos' : 'Instala la app para protegerlo mejor'}</div></div>
        <div class="kpi" style="--c:var(--cian)"><div class="etq">Espacio usado</div><div class="val" style="font-size:17px">${uso ? (uso.usage / 1048576).toFixed(1) + ' MB' : '—'}</div><div class="sub">${uso && uso.quota ? 'de ' + (uso.quota / 1073741824).toFixed(1) + ' GB disponibles' : ''}</div></div>
        <div class="kpi" style="--c:var(--violeta)"><div class="etq">Último respaldo</div><div class="val" style="font-size:17px">${S.ultimoRespaldo ? fechaHora(S.ultimoRespaldo) : 'Nunca'}</div><div class="sub">${S.jornadas.length} jornadas · ${S.pagos.length} pagos · ${S.bitacora.length} bitácoras · ${nFotos} fotos</div></div></div>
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
    vista().innerHTML = `<div class="menu-mas">
      <a href="#/obras">${ic.obras}<div><b>Obras</b><small>Crear, editar y cerrar obras · partidas y avances</small></div></a>
      <a href="#/informes">${ic.informes}<div><b>Informes</b><small>Asistencia, remuneraciones, por obra, fotos · PDF y CSV</small></div></a>
      <a href="#/respaldo">${ic.respaldo}<div><b>Respaldo y datos</b><small>Copias de seguridad, restauración, exportación</small></div></a></div>`;
  };

  // ---------------- PWA ----------------
  let actualizacionPedida = false;
  function registrarSW() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('sw.js').then(reg => {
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
  function estadoRed() { $('#pill-red').hidden = navigator.onLine; $('#estado-red').textContent = (navigator.onLine ? '● En línea' : '○ Sin conexión') + ' · v' + APP_VERSION; }

  async function iniciar() {
    $('#modal-cerrar').onclick = () => modal.cerrar();
    $('#modal-capa').addEventListener('click', e => { if (e.target.id === 'modal-capa') modal.cerrar(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#visor').hidden) $('.visor-cerrar').click(); else if (!$('#modal-capa').hidden) modal.cerrar(); } });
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
