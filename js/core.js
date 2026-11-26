/* OBRA CONTROL — lógica de negocio pura (sin DOM). Probada con Node. */
(function (root) {
  'use strict';

  const FECHA_INICIO = '2026-11-20';

  // Tabla histórica de tarifas. Cada jornada guarda la tarifa congelada al momento de registrarse.
  const TARIFAS_INICIALES = [
    { id: 'T2026-11-20', desde: '2026-11-20', puenteAlto: 50000, general: 70000, nota: 'Tarifa inicial' }
  ];

  const OBRAS_INICIALES = [
    { id: 'obra-san-miguel', codigo: 'SM', nombre: 'SAN MIGUEL', descripcion: 'Remodelación de plaza frente al Hospital Barros Luco',
      direccion: 'Plaza frente al Hospital Barros Luco', comuna: 'San Miguel', tipoTarifa: 'general', color: '#f5b301' },
    { id: 'obra-huechuraba', codigo: 'HU', nombre: 'HUECHURABA', descripcion: 'Remodelación de bandejón central de varias cuadras',
      direccion: 'Bandejón central', comuna: 'Huechuraba', tipoTarifa: 'general', color: '#a78bfa' },
    { id: 'obra-puente-alto', codigo: 'PA', nombre: 'PUENTE ALTO', descripcion: 'Obra en Paradero 51 de Santa Rosa',
      direccion: 'Paradero 51, Av. Santa Rosa', comuna: 'Puente Alto', tipoTarifa: 'puenteAlto', color: '#22d3ee' }
  ];

  // ---------- Fechas (siempre en hora local, formato YYYY-MM-DD) ----------
  const pad = n => String(n).padStart(2, '0');
  function hoyISO(d = new Date()) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function horaActual(d = new Date()) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function parseISO(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function esFechaValida(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
    const d = parseISO(s); return hoyISO(d) === s;
  }
  function sumarDias(s, n) { const d = parseISO(s); d.setDate(d.getDate() + n); return hoyISO(d); }
  // Semana lunes a domingo
  function inicioSemana(s) { const d = parseISO(s); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return hoyISO(d); }
  function finSemana(s) { return sumarDias(inicioSemana(s), 6); }
  function mesDe(s) { return s.slice(0, 7); }
  function inicioMes(ym) { return ym + '-01'; }
  function finMes(ym) { const [y, m] = ym.split('-').map(Number); return hoyISO(new Date(y, m, 0)); }
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function fechaLarga(s) { const d = parseISO(s); const t = DIAS[d.getDay()]; return t[0].toUpperCase() + t.slice(1) + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' ' + d.getFullYear(); }
  function fechaCorta(s) { if (!s) return ''; const [y, m, d] = s.split('-'); return d + '-' + m + '-' + y; }
  function nombreMes(ym) { const [y, m] = ym.split('-').map(Number); const t = MESES[m - 1]; return t[0].toUpperCase() + t.slice(1) + ' ' + y; }
  function diaSemanaCorto(s) { return DIAS[parseISO(s).getDay()].slice(0, 3); }

  // ---------- Horas ----------
  function aMinutos(hhmm) {
    if (!/^\d{1,2}:\d{2}$/.test(hhmm || '')) return null;
    const [h, m] = hhmm.split(':').map(Number);
    if (h > 23 || m > 59) return null;
    return h * 60 + m;
  }
  // Devuelve horas decimales; si la salida es menor que la entrada se asume cruce de medianoche.
  function calcularHoras(entrada, salida, colacionMin = 0) {
    const a = aMinutos(entrada), b = aMinutos(salida);
    if (a === null || b === null) return null;
    let diff = b - a; if (diff < 0) diff += 1440;
    diff -= Number(colacionMin) || 0;
    if (diff < 0) diff = 0;
    return Math.round(diff / 60 * 100) / 100;
  }
  function formatoHoras(h) {
    if (h === null || h === undefined || isNaN(h)) return '—';
    const min = Math.round(h * 60); return Math.floor(min / 60) + 'h ' + pad(min % 60) + 'm';
  }

  // ---------- Tarifas ----------
  function tarifaVigente(tarifas, fecha) {
    const ord = [...tarifas].sort((a, b) => a.desde.localeCompare(b.desde));
    let v = null;
    for (const t of ord) if (t.desde <= fecha) v = t;
    return v;
  }
  /**
   * Regla: una sola jornada por día y una sola tarifa.
   * Solo Puente Alto => tarifa Puente Alto. Cualquier otra obra (sola o combinada con PA) => tarifa general.
   */
  function calcularTarifa(obrasDelDia, tarifas, fecha) {
    if (!obrasDelDia || obrasDelDia.length === 0) throw new Error('Debe seleccionar al menos una obra');
    const t = tarifaVigente(tarifas, fecha);
    if (!t) throw new Error('No hay tarifa vigente para la fecha ' + fecha);
    const soloPA = obrasDelDia.every(o => o.tipoTarifa === 'puenteAlto');
    return {
      monto: soloPA ? t.puenteAlto : t.general,
      regla: soloPA ? 'Exclusivo Puente Alto' : (obrasDelDia.some(o => o.tipoTarifa === 'puenteAlto') ? 'Puente Alto + otra obra' : 'Otra obra'),
      tarifaId: t.id
    };
  }

  // ---------- Dinero ----------
  function clp(n) {
    const v = Math.round(Number(n) || 0);
    const s = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (v < 0 ? '-$' : '$') + s;
  }
  function parseMonto(txt) {
    if (typeof txt === 'number') return Math.round(txt);
    const limpio = String(txt || '').replace(/[^\d-]/g, '');
    return limpio ? parseInt(limpio, 10) : NaN;
  }

  const activas = js => js.filter(j => !j.anulada);

  /**
   * Asigna pagos a jornadas por orden de antigüedad (FIFO) para mostrar qué jornadas están pagadas.
   * Devuelve mapa jornadaId -> {pagado, pendiente, estado}
   */
  function asignarPagos(jornadas, pagos) {
    const js = activas(jornadas).sort((a, b) => a.fecha.localeCompare(b.fecha));
    let disponible = pagos.filter(p => !p.anulado).reduce((s, p) => s + p.monto, 0);
    const res = {};
    for (const j of js) {
      const aplicado = Math.min(disponible, j.tarifa);
      disponible -= aplicado;
      res[j.id] = { pagado: aplicado, pendiente: j.tarifa - aplicado, estado: aplicado >= j.tarifa ? 'pagada' : (aplicado > 0 ? 'parcial' : 'pendiente') };
    }
    return { porJornada: res, saldoAFavor: disponible };
  }

  function resumenFinanciero(jornadas, pagos, desde, hasta) {
    const enRango = f => (!desde || f >= desde) && (!hasta || f <= hasta);
    const js = activas(jornadas).filter(j => enRango(j.fecha));
    const ps = pagos.filter(p => !p.anulado && enRango(p.fecha));
    const devengado = js.reduce((s, j) => s + j.tarifa, 0);
    const recibido = ps.reduce((s, p) => s + p.monto, 0);
    return { jornadas: js.length, devengado, recibido, diferencia: devengado - recibido,
      horas: Math.round(js.reduce((s, j) => s + (j.horas || 0), 0) * 100) / 100 };
  }
  function saldoGlobal(jornadas, pagos) {
    const r = resumenFinanciero(jornadas, pagos);
    return { devengado: r.devengado, recibido: r.recibido, pendiente: Math.max(0, r.devengado - r.recibido), aFavor: Math.max(0, r.recibido - r.devengado) };
  }
  function agruparPor(items, claveFn) {
    const m = new Map();
    for (const it of items) { const k = claveFn(it); if (!m.has(k)) m.set(k, []); m.get(k).push(it); }
    return m;
  }
  function resumenPeriodos(jornadas, pagos, tipo) {
    const clave = tipo === 'semana' ? (f => inicioSemana(f)) : (f => mesDe(f));
    const keys = new Set();
    activas(jornadas).forEach(j => keys.add(clave(j.fecha)));
    pagos.filter(p => !p.anulado).forEach(p => keys.add(clave(p.fecha)));
    return [...keys].sort().reverse().map(k => {
      const desde = tipo === 'semana' ? k : inicioMes(k);
      const hasta = tipo === 'semana' ? sumarDias(k, 6) : finMes(k);
      return { clave: k, desde, hasta, ...resumenFinanciero(jornadas, pagos, desde, hasta) };
    });
  }

  // ---------- Validaciones ----------
  function validarJornada(j, existentes, editandoId) {
    const err = [];
    if (!esFechaValida(j.fecha)) err.push('Fecha inválida');
    else if (j.fecha < FECHA_INICIO) err.push('El historial comienza el ' + fechaCorta(FECHA_INICIO));
    if (!j.obraIds || j.obraIds.length === 0) err.push('Seleccione al menos una obra');
    if (j.entrada && aMinutos(j.entrada) === null) err.push('Hora de entrada inválida');
    if (j.salida && aMinutos(j.salida) === null) err.push('Hora de salida inválida');
    if (j.salida && !j.entrada) err.push('Registre la hora de entrada antes de la salida');
    const dup = existentes.find(x => !x.anulada && x.fecha === j.fecha && x.id !== editandoId);
    if (dup) err.push('Ya existe una jornada el ' + fechaCorta(j.fecha) + ' (una sola jornada por día). Edítela para agregar obras.');
    return err;
  }
  function validarPago(p) {
    const err = [];
    if (!esFechaValida(p.fecha)) err.push('Fecha inválida');
    if (!(p.monto > 0)) err.push('El monto debe ser mayor a cero');
    return err;
  }

  // Diferencias legibles para el historial de cambios
  function diferencias(antes, despues, campos) {
    const out = [];
    for (const [k, etiqueta] of Object.entries(campos)) {
      const a = JSON.stringify(antes[k] ?? null), b = JSON.stringify(despues[k] ?? null);
      if (a !== b) out.push({ campo: etiqueta, antes: antes[k] ?? '', despues: despues[k] ?? '' });
    }
    return out;
  }

  function uid(prefijo) {
    const r = (root.crypto && root.crypto.randomUUID) ? root.crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2));
    return (prefijo ? prefijo + '-' : '') + r;
  }

  // CSV con separador ; (Excel en configuración regional Chile) y BOM UTF-8
  function aCSV(filas, columnas) {
    const esc = v => {
      if (v === null || v === undefined) v = '';
      v = String(v);
      return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    };
    const cab = columnas.map(c => esc(c.titulo)).join(';');
    const cuerpo = filas.map(f => columnas.map(c => esc(typeof c.valor === 'function' ? c.valor(f) : f[c.valor])).join(';'));
    return '﻿' + [cab, ...cuerpo].join('\r\n');
  }

  const API = { FECHA_INICIO, TARIFAS_INICIALES, OBRAS_INICIALES, hoyISO, horaActual, parseISO, esFechaValida, sumarDias,
    inicioSemana, finSemana, mesDe, inicioMes, finMes, fechaLarga, fechaCorta, nombreMes, diaSemanaCorto, aMinutos, calcularHoras,
    formatoHoras, tarifaVigente, calcularTarifa, clp, parseMonto, asignarPagos, resumenFinanciero, saldoGlobal, agruparPor,
    resumenPeriodos, validarJornada, validarPago, diferencias, uid, aCSV, MESES };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.OC = root.OC || {}; root.OC.core = API;
})(typeof self !== 'undefined' ? self : globalThis);
