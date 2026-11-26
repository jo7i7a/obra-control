/* OBRA CONTROL — Planificación y cumplimiento de obra (lógica pura, sin DOM). Probada con Node.
   Modelo: cada compromiso tiene fecha de inicio y fecha límite vigentes + fecha original inmutable.
   - Reprogramar (antes de vencer): cambia fechas vigentes, conserva fecha original y registra la reprogramación.
   - No cumplido: el compromiso queda INCUMPLIDO en su fecha (cuenta en el % de cumplimiento) y se crea
     una continuación con la nueva fecha comprometida, enlazada (origenId / reprogramadoA).
   - Dependencias: un compromiso no puede iniciarse ni cumplirse si sus predecesores (o su continuación) no están cumplidos. */
(function (root) {
  'use strict';
  const C = root.OC ? root.OC.core : require('./core.js');

  const ESTADOS = {
    programado: { nombre: 'Programado', color: '#36d6f0' },
    en_ejecucion: { nombre: 'En ejecución', color: '#f7b32b' },
    cumplido: { nombre: 'Cumplido', color: '#46d98a' },
    incumplido: { nombre: 'Incumplido', color: '#ff6b6b' },
    bloqueado: { nombre: 'Bloqueado', color: '#a48bff' }
  };
  const FINALES = ['cumplido', 'incumplido'];
  const esFinal = c => FINALES.includes(c.estado);

  function diasEntre(a, b) { return Math.round((C.parseISO(b) - C.parseISO(a)) / 86400000); }
  const mapaDe = lista => new Map(lista.map(c => [c.id, c]));

  /** Vencido: no terminado y su fecha límite ya pasó */
  function esAtrasado(c, hoy) { return !esFinal(c) && c.fechaLimite < hoy; }

  /** Días de retraso respecto de la fecha límite vigente */
  function diasRetraso(c, hoy) {
    if (c.estado === 'cumplido') return Math.max(0, diasEntre(c.fechaLimite, c.finReal || c.fechaLimite));
    if (c.estado === 'incumplido') return Math.max(0, diasEntre(c.fechaLimite, c.nuevaFecha || c.fechaLimite));
    return c.fechaLimite < hoy ? diasEntre(c.fechaLimite, hoy) : 0;
  }
  /** Retraso acumulado respecto de la fecha original comprometida (a lo largo de reprogramaciones) */
  function retrasoAcumulado(c, hoy) {
    const ref = c.estado === 'cumplido' ? (c.finReal || c.fechaLimite) : (c.estado === 'incumplido' ? (c.nuevaFecha || c.fechaLimite) : (c.fechaLimite < hoy ? hoy : c.fechaLimite));
    return Math.max(0, diasEntre(c.fechaOriginal || c.fechaLimite, ref));
  }

  /** Sigue la cadena de reprogramaciones por incumplimiento hasta el compromiso vigente */
  function vigente(c, mapa) {
    let x = c, n = 0;
    while (x && x.reprogramadoA && mapa.get(x.reprogramadoA) && n++ < 100) x = mapa.get(x.reprogramadoA);
    return x;
  }
  function cadena(c, mapa) {
    let r = c, n = 0;
    while (r.origenId && mapa.get(r.origenId) && n++ < 100) r = mapa.get(r.origenId);
    const out = [r]; n = 0;
    while (out[out.length - 1].reprogramadoA && mapa.get(out[out.length - 1].reprogramadoA) && n++ < 100) out.push(mapa.get(out[out.length - 1].reprogramadoA));
    return out;
  }
  /** Predecesores aún no cumplidos (considerando sus continuaciones) */
  function depsPendientes(c, mapa) {
    return (c.dependencias || []).map(id => mapa.get(id)).filter(Boolean).map(d => vigente(d, mapa)).filter(d => d.estado !== 'cumplido');
  }
  /** Sucesores: compromisos que dependen de c (o de algún eslabón de su cadena) */
  function sucesores(c, lista, mapa) {
    const ids = new Set(cadena(c, mapa).map(x => x.id));
    return lista.filter(x => (x.dependencias || []).some(d => ids.has(d)));
  }
  /** ¿Agregar estas dependencias a `id` crea un ciclo? */
  function creaCiclo(id, deps, mapa) {
    const visto = new Set(), pila = [...deps];
    while (pila.length) {
      const d = pila.pop();
      if (d === id) return true;
      if (visto.has(d)) continue; visto.add(d);
      const x = mapa.get(d); if (!x) continue;
      (x.dependencias || []).forEach(y => pila.push(y));
      if (x.origenId) pila.push(x.origenId);
    }
    return false;
  }

  function validarCompromiso(c, lista, editandoId) {
    const err = [];
    if (!c.obraId) err.push('Seleccione la obra');
    if (!(c.titulo || '').trim()) err.push('Indique la actividad o compromiso');
    if (!C.esFechaValida(c.fechaInicio)) err.push('Fecha de inicio inválida');
    if (!C.esFechaValida(c.fechaLimite)) err.push('Fecha límite inválida');
    if (C.esFechaValida(c.fechaInicio) && c.fechaInicio < C.FECHA_INICIO) err.push('El historial comienza el ' + C.fechaCorta(C.FECHA_INICIO));
    if (C.esFechaValida(c.fechaInicio) && C.esFechaValida(c.fechaLimite) && c.fechaLimite < c.fechaInicio) err.push('La fecha límite no puede ser anterior a la fecha de inicio');
    const deps = c.dependencias || [];
    if (editandoId && deps.includes(editandoId)) err.push('Una actividad no puede depender de sí misma');
    else if (editandoId && creaCiclo(editandoId, deps, mapaDe(lista))) err.push('Esas dependencias crean un ciclo (A espera a B y B espera a A)');
    return err;
  }

  /** Validación de cambios de estado. datos: {inicioReal, finReal, motivo, nuevaFecha, nuevoInicio} */
  function validarTransicion(c, nuevo, datos, lista, hoy) {
    const err = [], mapa = mapaDe(lista), d = datos || {};
    if (!ESTADOS[nuevo]) return ['Estado desconocido'];
    if (c.estado === 'incumplido') return ['El compromiso ya fue marcado como incumplido y reprogramado; gestione su continuación'];
    if (c.estado === 'cumplido' && nuevo !== 'en_ejecucion') return ['El compromiso ya está cumplido. Use "Reabrir" si fue un error'];
    if (c.estado === 'cumplido' && nuevo === 'en_ejecucion' && !(d.motivo || '').trim()) err.push('Indique el motivo para reabrir el compromiso');
    if (nuevo === 'en_ejecucion' || nuevo === 'cumplido') {
      const p = depsPendientes(c, mapa);
      if (p.length) err.push('Antes debe terminarse: ' + p.map(x => x.titulo).join(', '));
    }
    if (nuevo === 'en_ejecucion' && c.estado !== 'cumplido') {
      const f = d.inicioReal || hoy;
      if (!C.esFechaValida(f)) err.push('Fecha real de inicio inválida');
      else if (f > hoy) err.push('La fecha real de inicio no puede ser futura');
      else if (f < C.FECHA_INICIO) err.push('Fecha anterior al inicio del historial');
    }
    if (nuevo === 'cumplido') {
      const fin = d.finReal, ini = d.inicioReal || c.inicioReal;
      if (!C.esFechaValida(fin)) err.push('Indique la fecha real de finalización');
      else {
        if (fin > hoy) err.push('La fecha real de finalización no puede ser futura');
        if (fin < C.FECHA_INICIO) err.push('Fecha anterior al inicio del historial');
        if (ini && C.esFechaValida(ini) && fin < ini) err.push('La finalización no puede ser anterior al inicio real');
      }
      if (ini && !C.esFechaValida(ini)) err.push('Fecha real de inicio inválida');
      else if (ini && ini > hoy) err.push('La fecha real de inicio no puede ser futura');
    }
    if (nuevo === 'incumplido') {
      if (!(d.motivo || '').trim()) err.push('Registre el motivo del incumplimiento');
      if (!C.esFechaValida(d.nuevaFecha)) err.push('Indique la nueva fecha comprometida');
      else {
        if (d.nuevaFecha <= c.fechaLimite) err.push('La nueva fecha debe ser posterior a la fecha límite incumplida (' + C.fechaCorta(c.fechaLimite) + ')');
        if (d.nuevaFecha < hoy) err.push('La nueva fecha comprometida no puede estar en el pasado');
        if (d.nuevoInicio && (!C.esFechaValida(d.nuevoInicio) || d.nuevoInicio > d.nuevaFecha)) err.push('El nuevo inicio debe ser una fecha válida anterior o igual a la nueva fecha límite');
      }
    }
    if (nuevo === 'bloqueado' && !(d.motivo || '').trim()) err.push('Registre el motivo del bloqueo');
    if (nuevo === 'programado' && c.estado !== 'bloqueado' && c.estado !== 'en_ejecucion') err.push('Cambio de estado no permitido');
    return err;
  }

  function validarReprogramacion(c, inicio, limite, motivo, hoy) {
    const err = [];
    if (esFinal(c)) err.push('No se puede reprogramar un compromiso ' + ESTADOS[c.estado].nombre.toLowerCase());
    if (esAtrasado(c, hoy)) err.push('El compromiso está vencido: márquelo como "No cumplido" con su motivo y nueva fecha');
    if (!(motivo || '').trim()) err.push('Indique el motivo de la reprogramación');
    if (!C.esFechaValida(inicio) || !C.esFechaValida(limite)) err.push('Fechas inválidas');
    else {
      if (limite < inicio) err.push('La fecha límite no puede ser anterior al inicio');
      if (limite < hoy) err.push('La nueva fecha límite no puede estar en el pasado');
      if (inicio < C.FECHA_INICIO) err.push('Fecha anterior al inicio del historial');
      if (inicio === c.fechaInicio && limite === c.fechaLimite) err.push('Las fechas no cambiaron');
    }
    return err;
  }

  /** Indicador de cumplimiento (PPC): de los compromisos cuya fecha límite está en el período y ya venció
      (o que ya fueron cerrados), qué porcentaje se cumplió. */
  function cumplimiento(lista, f, hoy) {
    const enRango = lista.filter(c => (!f.desde || c.fechaLimite >= f.desde) && (!f.hasta || c.fechaLimite <= f.hasta) && (!f.obraId || c.obraId === f.obraId));
    const evaluables = enRango.filter(c => esFinal(c) || c.fechaLimite < hoy);
    const cumplidos = evaluables.filter(c => c.estado === 'cumplido');
    const enPlazo = cumplidos.filter(c => (c.finReal || c.fechaLimite) <= c.fechaLimite);
    const r = {
      total: enRango.length, evaluables: evaluables.length, cumplidos: cumplidos.length, enPlazo: enPlazo.length,
      fueraPlazo: cumplidos.length - enPlazo.length,
      incumplidos: evaluables.filter(c => c.estado === 'incumplido').length,
      atrasados: enRango.filter(c => esAtrasado(c, hoy)).length,
      bloqueados: enRango.filter(c => c.estado === 'bloqueado').length,
      enEjecucion: enRango.filter(c => c.estado === 'en_ejecucion').length,
      porVencer: enRango.filter(c => !esFinal(c) && c.fechaLimite >= hoy).length
    };
    r.pct = r.evaluables ? Math.round(r.cumplidos / r.evaluables * 100) : null;
    r.pctPlazo = r.evaluables ? Math.round(r.enPlazo / r.evaluables * 100) : null;
    return r;
  }

  /** Compromisos de un día: los que vencen ese día y los que están en curso (empezaron y vencen después) */
  function delDia(lista, fecha) {
    return {
      vencen: lista.filter(c => c.fechaLimite === fecha),
      enCurso: lista.filter(c => c.fechaInicio <= fecha && c.fechaLimite > fecha && (!esFinal(c) || (c.finReal && c.finReal >= fecha)))
    };
  }
  function atrasados(lista, hoy) {
    return lista.filter(c => esAtrasado(c, hoy)).sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite));
  }

  const API = { ESTADOS, FINALES, esFinal, diasEntre, mapaDe, esAtrasado, diasRetraso, retrasoAcumulado, vigente, cadena, depsPendientes,
    sucesores, creaCiclo, validarCompromiso, validarTransicion, validarReprogramacion, cumplimiento, delDia, atrasados };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.OC = root.OC || {}; root.OC.plan = API;
})(typeof self !== 'undefined' ? self : globalThis);
