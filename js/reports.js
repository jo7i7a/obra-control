/* OBRA CONTROL — informes CSV y PDF (jsPDF local, funciona offline) */
(function (root) {
  'use strict';
  const C = root.OC.core;
  const TIPOS = [
    { id: 'asistencia', nombre: 'Informe de asistencia' },
    { id: 'remuneraciones', nombre: 'Informe de remuneraciones' },
    { id: 'obra', nombre: 'Informe individual por obra', requiereObra: true },
    { id: 'actividades', nombre: 'Historial de actividades (bitácora)' },
    { id: 'fotos', nombre: 'Registro fotográfico' },
    { id: 'cumplimiento', nombre: 'Informe de cumplimiento' }
  ];
  const nom = (S, id) => (S.obras.find(o => o.id === id) || {}).nombre || '(obra eliminada)';
  const enRango = (f, st) => f >= st.desde && f <= st.hasta;
  function valorCelda(c, f) {
    const v = typeof c.valor === 'function' ? c.valor(f) : f[c.valor];
    if (c.fmt === 'clp') return C.clp(v);
    if (c.fmt === 'fecha') return C.fechaCorta(v);
    return v ?? '';
  }

  function jornadasFiltradas(st, S) {
    return S.jornadas.filter(j => !j.anulada && enRango(j.fecha, st) && (!st.obra || j.obraIds.includes(st.obra))).sort((a, b) => a.fecha.localeCompare(b.fecha));
  }

  async function generar(st, S) {
    const obraTxt = st.obra ? nom(S, st.obra) : 'Todas las obras';
    const tipo = TIPOS.find(t => t.id === st.tipo);
    const base = { titulo: tipo.nombre, subtitulo: 'Período ' + C.fechaCorta(st.desde) + ' al ' + C.fechaCorta(st.hasta) + ' · ' + obraTxt };

    if (st.tipo === 'asistencia') {
      const js = jornadasFiltradas(st, S);
      const horas = js.reduce((s, j) => s + (j.horas || 0), 0);
      return { ...base, filas: js,
        columnas: [{ titulo: 'Fecha', valor: 'fecha', fmt: 'fecha' }, { titulo: 'Día', valor: j => C.diaSemanaCorto(j.fecha) },
          { titulo: 'Obras', valor: j => j.obraIds.map(id => nom(S, id)).join(' + ') }, { titulo: 'Entrada', valor: 'entrada' }, { titulo: 'Salida', valor: 'salida' },
          { titulo: 'Colación (min)', valor: j => j.colacion || 0, num: true }, { titulo: 'Horas', valor: j => j.horas != null ? j.horas.toFixed(2).replace('.', ',') : '', num: true },
          { titulo: 'Corregida', valor: j => (j.historial || []).some(h => h.tipo === 'correccion') ? 'Sí' : '' }, { titulo: 'Observaciones', valor: 'observaciones' }],
        resumen: [['Jornadas', String(js.length)], ['Horas totales', C.formatoHoras(horas)], ['Promedio por jornada', js.filter(j => j.horas != null).length ? C.formatoHoras(horas / js.filter(j => j.horas != null).length) : '—']] };
    }
    if (st.tipo === 'remuneraciones') {
      const js = jornadasFiltradas(st, S);
      const asig = C.asignarPagos(S.jornadas, S.pagos).porJornada;
      const pagos = S.pagos.filter(p => !p.anulado && enRango(p.fecha, st)).sort((a, b) => a.fecha.localeCompare(b.fecha));
      const dev = js.reduce((s, j) => s + j.tarifa, 0), rec = pagos.reduce((s, p) => s + p.monto, 0);
      const g = C.saldoGlobal(S.jornadas, S.pagos);
      return { ...base, filas: js, pagos,
        columnas: [{ titulo: 'Fecha', valor: 'fecha', fmt: 'fecha' }, { titulo: 'Obras', valor: j => j.obraIds.map(id => nom(S, id)).join(' + ') },
          { titulo: 'Regla aplicada', valor: 'regla' }, { titulo: 'Tarifa', valor: 'tarifa', fmt: 'clp', num: true },
          { titulo: 'Cubierto', valor: j => asig[j.id].pagado, fmt: 'clp', num: true }, { titulo: 'Pendiente', valor: j => asig[j.id].pendiente, fmt: 'clp', num: true },
          { titulo: 'Estado', valor: j => asig[j.id].estado }],
        columnasPagos: [{ titulo: 'Fecha', valor: 'fecha', fmt: 'fecha' }, { titulo: 'Tipo', valor: p => p.tipo === 'abono' ? 'Abono parcial' : 'Pago' },
          { titulo: 'Forma de pago', valor: 'medio' }, { titulo: 'Período', valor: 'periodo' }, { titulo: 'Monto', valor: 'monto', fmt: 'clp', num: true }, { titulo: 'Observación', valor: 'observacion' }],
        resumen: [['Jornadas', String(js.length)], ['Devengado período', C.clp(dev)], ['Recibido período', C.clp(rec)], ['Saldo pendiente total', C.clp(g.pendiente)]],
        semanas: C.resumenPeriodos(S.jornadas.filter(j => !st.obra || j.obraIds.includes(st.obra)), S.pagos, 'semana').filter(r => r.hasta >= st.desde && r.desde <= st.hasta).reverse() };
    }
    if (st.tipo === 'obra') {
      const o = S.obras.find(x => x.id === st.obra);
      const js = jornadasFiltradas(st, S);
      const bits = S.bitacora.filter(b => b.obraId === st.obra && enRango(b.fecha, st)).sort((a, b) => a.fecha.localeCompare(b.fecha));
      const partidas = o.partidas || [];
      const avance = partidas.length ? Math.round(partidas.reduce((s, p) => s + (Number(p.avance) || 0), 0) / partidas.length) : null;
      return { ...base, obra: o, bits, partidas, avances: (o.avances || []).filter(a => enRango(a.fecha, st)).sort((a, b) => a.fecha.localeCompare(b.fecha)),
        filas: js,
        columnas: [{ titulo: 'Fecha', valor: 'fecha', fmt: 'fecha' }, { titulo: 'Entrada', valor: 'entrada' }, { titulo: 'Salida', valor: 'salida' },
          { titulo: 'Otras obras el mismo día', valor: j => j.obraIds.filter(id => id !== st.obra).map(id => nom(S, id)).join(', ') },
          { titulo: 'Tarifa del día', valor: 'tarifa', fmt: 'clp', num: true }, { titulo: 'Observaciones', valor: 'observaciones' }],
        resumen: [['Visitas', String(js.length)], ['Registros bitácora', String(bits.length)], ['Partidas ejecutadas', partidas.filter(p => p.estado === 'ejecutada').length + '/' + partidas.length], ['Avance promedio', avance != null ? avance + '%' : '—']] };
    }
    if (st.tipo === 'actividades') {
      const bits = S.bitacora.filter(b => enRango(b.fecha, st) && (!st.obra || b.obraId === st.obra)).sort((a, b) => a.fecha.localeCompare(b.fecha));
      return { ...base, filas: bits,
        columnas: [{ titulo: 'Fecha', valor: 'fecha', fmt: 'fecha' }, { titulo: 'Obra', valor: b => nom(S, b.obraId) }, { titulo: 'Actividades', valor: 'actividades' },
          { titulo: 'Entregas a maestros', valor: 'entregas' }, { titulo: 'Mediciones / replanteos', valor: 'mediciones' }, { titulo: 'Problemas', valor: 'problemas' },
          { titulo: 'Pendientes', valor: b => b.pendientes ? b.pendientes + (b.pendienteResuelto ? ' [RESUELTO]' : '') : '' }, { titulo: 'Fotos', valor: b => (b.fotoIds || []).length, num: true }],
        resumen: [['Registros', String(bits.length)], ['Con problemas', String(bits.filter(b => b.problemas).length)], ['Pendientes abiertos', String(bits.filter(b => b.pendientes && !b.pendienteResuelto).length)]] };
    }
    if (st.tipo === 'fotos') {
      const todas = await root.OC.db.getAll('fotos');
      const fotos = todas.filter(f => enRango(f.fecha, st) && (!st.obra || f.obraId === st.obra)).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.creada.localeCompare(b.creada));
      return { ...base, filas: fotos,
        columnas: [{ titulo: 'Fecha', valor: 'fecha', fmt: 'fecha' }, { titulo: 'Obra', valor: f => nom(S, f.obraId) }, { titulo: 'Descripción', valor: 'descripcion' },
          { titulo: 'Resolución', valor: f => f.ancho + 'x' + f.alto }, { titulo: 'Tamaño (KB)', valor: f => Math.round(f.tamano / 1024), num: true }, { titulo: 'Archivo original', valor: 'nombreOriginal' }],
        resumen: [['Fotografías', String(fotos.length)], ['Tamaño total', (fotos.reduce((s, f) => s + f.tamano, 0) / 1048576).toFixed(1) + ' MB']] };
    }
    if (st.tipo === 'cumplimiento') {
      const P = root.OC.plan, hoy = C.hoyISO(), L = S.compromisos || [];
      const lista = L.filter(c => enRango(c.fechaLimite, st) && (!st.obra || c.obraId === st.obra)).sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite) || a.obraId.localeCompare(b.obraId));
      const r = P.cumplimiento(L, { desde: st.desde, hasta: st.hasta, obraId: st.obra }, hoy);
      const porObra = S.obras.map(o => ({ obra: o.nombre, ...P.cumplimiento(L, { desde: st.desde, hasta: st.hasta, obraId: o.id }, hoy) })).filter(x => x.total);
      const motivos = lista.filter(c => c.estado === 'incumplido' || c.estado === 'bloqueado');
      return { ...base, filas: lista, porObra, motivos,
        columnas: [{ titulo: 'Fecha límite', valor: 'fechaLimite', fmt: 'fecha' }, { titulo: 'Obra', valor: c => nom(S, c.obraId) }, { titulo: 'Actividad', valor: 'titulo' },
          { titulo: 'Responsable', valor: 'responsable' }, { titulo: 'Estado', valor: c => P.ESTADOS[c.estado].nombre + (P.esAtrasado(c, hoy) ? ' (atrasado)' : '') },
          { titulo: 'Fin real', valor: c => C.fechaCorta(c.finReal) }, { titulo: 'Días retraso', valor: c => P.diasRetraso(c, hoy), num: true },
          { titulo: 'Fecha original', valor: c => C.fechaCorta(c.fechaOriginal) }, { titulo: 'Motivo / observación', valor: c => c.motivo || c.motivoBloqueo || '' }],
        resumen: [['Cumplimiento', r.pct == null ? '—' : r.pct + '%'], ['Cumplidos / vencidos', r.cumplidos + ' / ' + r.evaluables], ['En plazo', r.pctPlazo == null ? '—' : r.pctPlazo + '%'], ['Atrasados', String(r.atrasados)], ['Incumplidos', String(r.incumplidos)]] };
    }
    throw new Error('Tipo de informe desconocido');
  }

  const sufijo = st => C.fechaCorta(st.desde) + '_' + C.fechaCorta(st.hasta);
  const csvCols = cols => cols.map(c => ({ titulo: c.titulo, valor: f => { const v = typeof c.valor === 'function' ? c.valor(f) : f[c.valor]; return c.fmt === 'fecha' ? C.fechaCorta(v) : v; } }));

  async function exportarCSV(st, S) {
    const inf = await generar(st, S);
    let csv = C.aCSV(inf.filas, csvCols(inf.columnas));
    if (inf.pagos) csv += '\r\n\r\nPAGOS RECIBIDOS\r\n' + C.aCSV(inf.pagos, csvCols(inf.columnasPagos)).slice(1);
    if (inf.resumen) csv += '\r\n\r\nRESUMEN\r\n' + inf.resumen.map(r => r[0] + ';' + r[1]).join('\r\n');
    return { blob: new Blob([csv], { type: 'text/csv;charset=utf-8' }), nombre: 'obra-control_' + st.tipo + (st.obra ? '_' + nom(S, st.obra).replace(/\s+/g, '-') : '') + '_' + sufijo(st) + '.csv' };
  }

  async function exportarTabla(tabla, S) {
    const defs = {
      jornadas: [S.jornadas, [{ titulo: 'ID', valor: 'id' }, { titulo: 'Fecha', valor: j => C.fechaCorta(j.fecha) }, { titulo: 'Obras', valor: j => j.obraIds.map(id => nom(S, id)).join(' + ') },
        { titulo: 'Entrada', valor: 'entrada' }, { titulo: 'Salida', valor: 'salida' }, { titulo: 'Colación', valor: 'colacion' }, { titulo: 'Horas', valor: j => j.horas != null ? String(j.horas).replace('.', ',') : '' },
        { titulo: 'Tarifa', valor: 'tarifa' }, { titulo: 'Regla', valor: 'regla' }, { titulo: 'Tarifa ID', valor: 'tarifaId' }, { titulo: 'Anulada', valor: j => j.anulada ? 'Sí' : '' },
        { titulo: 'Cambios', valor: j => (j.historial || []).length - 1 }, { titulo: 'Observaciones', valor: 'observaciones' }]],
      pagos: [S.pagos, [{ titulo: 'ID', valor: 'id' }, { titulo: 'Fecha', valor: p => C.fechaCorta(p.fecha) }, { titulo: 'Monto', valor: 'monto' }, { titulo: 'Tipo', valor: 'tipo' },
        { titulo: 'Forma de pago', valor: 'medio' }, { titulo: 'Período', valor: 'periodo' }, { titulo: 'Anulado', valor: p => p.anulado ? 'Sí' : '' }, { titulo: 'Observación', valor: 'observacion' }]],
      bitacora: [S.bitacora, [{ titulo: 'ID', valor: 'id' }, { titulo: 'Fecha', valor: b => C.fechaCorta(b.fecha) }, { titulo: 'Obra', valor: b => nom(S, b.obraId) }, { titulo: 'Actividades', valor: 'actividades' },
        { titulo: 'Entregas', valor: 'entregas' }, { titulo: 'Mediciones', valor: 'mediciones' }, { titulo: 'Problemas', valor: 'problemas' }, { titulo: 'Pendientes', valor: 'pendientes' },
        { titulo: 'Pendiente resuelto', valor: b => b.pendienteResuelto ? 'Sí' : '' }, { titulo: 'Fotos', valor: b => (b.fotoIds || []).length }]],
      obras: [S.obras, [{ titulo: 'ID', valor: 'id' }, { titulo: 'Nombre', valor: 'nombre' }, { titulo: 'Código', valor: 'codigo' }, { titulo: 'Descripción', valor: 'descripcion' }, { titulo: 'Dirección', valor: 'direccion' },
        { titulo: 'Comuna', valor: 'comuna' }, { titulo: 'Responsable', valor: 'responsable' }, { titulo: 'Estado', valor: 'estado' }, { titulo: 'Tipo tarifa', valor: 'tipoTarifa' },
        { titulo: 'Inicio', valor: o => C.fechaCorta(o.fechaInicio) }, { titulo: 'Cierre', valor: o => C.fechaCorta(o.fechaCierre) }, { titulo: 'Partidas', valor: o => (o.partidas || []).length }]],
      compromisos: [S.compromisos || [], [{ titulo: 'ID', valor: 'id' }, { titulo: 'Obra', valor: c => nom(S, c.obraId) }, { titulo: 'Actividad', valor: 'titulo' }, { titulo: 'Descripción', valor: 'descripcion' },
        { titulo: 'Responsable', valor: 'responsable' }, { titulo: 'Inicio', valor: c => C.fechaCorta(c.fechaInicio) }, { titulo: 'Fecha límite', valor: c => C.fechaCorta(c.fechaLimite) },
        { titulo: 'Fecha original', valor: c => C.fechaCorta(c.fechaOriginal) }, { titulo: 'Estado', valor: 'estado' }, { titulo: 'Inicio real', valor: c => C.fechaCorta(c.inicioReal) },
        { titulo: 'Fin real', valor: c => C.fechaCorta(c.finReal) }, { titulo: 'Motivo', valor: c => c.motivo || c.motivoBloqueo || '' }, { titulo: 'Reprogramaciones', valor: c => (c.reprogramaciones || []).length },
        { titulo: 'Depende de', valor: c => (c.dependencias || []).map(id => ((S.compromisos || []).find(x => x.id === id) || {}).titulo || '').join(' | ') }, { titulo: 'Fotos', valor: c => (c.fotoIds || []).length }]]
    };
    const [filas, cols] = defs[tabla];
    return { blob: new Blob([C.aCSV(filas, cols)], { type: 'text/csv;charset=utf-8' }), nombre: 'obra-control_tabla_' + tabla + '_' + C.hoyISO() + '.csv' };
  }

  // ---------------- PDF ----------------
  let cargaPDF = null;
  function cargarScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar ' + src)); document.head.appendChild(s); });
  }
  function cargarJsPDF() {
    if (root.jspdf && root.jspdf.jsPDF && root.jspdf.jsPDF.API.autoTable) return Promise.resolve();
    return cargaPDF || (cargaPDF = cargarScript('vendor/jspdf.umd.min.js').then(() => cargarScript('vendor/jspdf.plugin.autotable.min.js')).catch(e => { cargaPDF = null; throw e; }));
  }
  // jsPDF con fuentes estándar usa WinAnsi: reemplazar caracteres fuera de rango
  const pdfTxt = s => String(s ?? '').replace(/[→⇒]/g, '->').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF–—•€]/g, '');

  function blobADataURL(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); }); }

  async function exportarPDF(st, S) {
    await cargarJsPDF();
    const inf = await generar(st, S);
    const { jsPDF } = root.jspdf;
    const ancho = st.tipo === 'actividades' || st.tipo === 'asistencia' || st.tipo === 'cumplimiento';
    const doc = new jsPDF({ orientation: ancho ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 12;
    const AMBAR = [245, 179, 1], OSCURO = [19, 27, 36];

    // Cabecera
    doc.setFillColor(...OSCURO); doc.rect(0, 0, W, 26, 'F');
    doc.setFillColor(...AMBAR); doc.rect(0, 26, W, 1.2, 'F');
    doc.setTextColor(245, 179, 1); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text('OBRA CONTROL', M, 9);
    doc.setTextColor(255, 255, 255); doc.setFontSize(15); doc.text(pdfTxt(inf.titulo), M, 17);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(190, 200, 212); doc.text(pdfTxt(inf.subtitulo), M, 22.5);
    const gen = new Date(); doc.text('Generado ' + C.fechaCorta(C.hoyISO(gen)) + ' ' + C.horaActual(gen), W - M, 9, { align: 'right' });
    let y = 34;

    // Resumen en cajas
    if (inf.resumen) {
      const n = inf.resumen.length, gap = 3, bw = (W - 2 * M - gap * (n - 1)) / n;
      inf.resumen.forEach((r, i) => {
        const x = M + i * (bw + gap);
        doc.setDrawColor(210, 216, 224); doc.setFillColor(246, 248, 250); doc.roundedRect(x, y, bw, 15, 1.5, 1.5, 'FD');
        doc.setFillColor(...AMBAR); doc.rect(x, y, 1.2, 15, 'F');
        doc.setTextColor(100, 112, 128); doc.setFontSize(7.5); doc.text(pdfTxt(r[0]).toUpperCase(), x + 4, y + 5.5);
        doc.setTextColor(20, 26, 34); doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.text(pdfTxt(r[1]), x + 4, y + 12); doc.setFont('helvetica', 'normal');
      });
      y += 21;
    }
    const tabla = (titulo, cols, filas, opciones = {}) => {
      if (titulo) {
        if (y > H - 30) { doc.addPage(); y = 16; }
        doc.setTextColor(20, 26, 34); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text(pdfTxt(titulo), M, y); doc.setFont('helvetica', 'normal'); y += 2.5;
      }
      if (!filas.length) { doc.setFontSize(9); doc.setTextColor(120, 130, 140); doc.text('Sin registros en el período.', M, y + 5); y += 11; return; }
      doc.autoTable({
        startY: y, margin: { left: M, right: M, top: 14 }, head: [cols.map(c => pdfTxt(c.titulo))],
        body: filas.map(f => cols.map(c => pdfTxt(valorCelda(c, f)))),
        foot: opciones.pie ? [opciones.pie.map(pdfTxt)] : undefined, showFoot: 'lastPage',
        styles: { fontSize: 8, cellPadding: 1.8, lineColor: [220, 225, 232], lineWidth: 0.1, textColor: [30, 36, 44], overflow: 'linebreak' },
        headStyles: { fillColor: OSCURO, textColor: [245, 179, 1], fontStyle: 'bold' },
        footStyles: { fillColor: [238, 241, 245], textColor: [20, 26, 34], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 249, 251] },
        columnStyles: Object.fromEntries(cols.map((c, i) => [i, c.num ? { halign: 'right' } : {}])),
      });
      y = doc.lastAutoTable.finalY + 8;
    };

    if (st.tipo === 'remuneraciones') {
      const tot = inf.filas.reduce((s, j) => s + j.tarifa, 0);
      tabla('Jornadas valorizadas', inf.columnas, inf.filas, { pie: ['Total', '', '', C.clp(tot), '', '', ''] });
      tabla('Pagos y abonos recibidos', inf.columnasPagos, inf.pagos, { pie: ['Total', '', '', '', C.clp(inf.pagos.reduce((s, p) => s + p.monto, 0)), ''] });
      tabla('Resumen semanal', [{ titulo: 'Semana', valor: r => C.fechaCorta(r.desde) + ' - ' + C.fechaCorta(r.hasta) }, { titulo: 'Jornadas', valor: 'jornadas', num: true },
        { titulo: 'Devengado', valor: 'devengado', fmt: 'clp', num: true }, { titulo: 'Recibido', valor: 'recibido', fmt: 'clp', num: true }, { titulo: 'Diferencia', valor: 'diferencia', fmt: 'clp', num: true }], inf.semanas);
      doc.setFontSize(8); doc.setTextColor(110, 120, 130);
      const tv = C.tarifaVigente(S.tarifas, st.hasta) || {};
      doc.text(pdfTxt('Reglas: ' + C.clp(tv.puenteAlto) + ' por jornada exclusiva en Puente Alto; ' + C.clp(tv.general) + ' en cualquier otra obra o combinación. Una sola jornada y tarifa por día. Cada jornada conserva la tarifa con que fue registrada.'), M, Math.min(y, H - 18), { maxWidth: W - 2 * M });
    } else if (st.tipo === 'obra') {
      const o = inf.obra;
      doc.setFontSize(9); doc.setTextColor(40, 48, 58);
      const info = [['Obra', o.nombre], ['Descripción', o.descripcion], ['Dirección', [o.direccion, o.comuna].filter(Boolean).join(', ')], ['Responsable', o.responsable || '-'], ['Estado', o.estado + (o.fechaCierre ? ' (cierre ' + C.fechaCorta(o.fechaCierre) + ')' : '')]];
      info.forEach(([k, v]) => { doc.setFont('helvetica', 'bold'); doc.text(pdfTxt(k + ':'), M, y); doc.setFont('helvetica', 'normal'); doc.text(pdfTxt(v || '-'), M + 28, y, { maxWidth: W - 2 * M - 28 }); y += 5; });
      y += 3;
      tabla('Partidas', [{ titulo: 'Partida', valor: 'nombre' }, { titulo: 'Cantidad', valor: p => [p.cantidad, p.unidad].filter(Boolean).join(' ') }, { titulo: 'Estado', valor: 'estado' }, { titulo: 'Avance', valor: p => (Number(p.avance) || 0) + '%', num: true }, { titulo: 'Observaciones', valor: 'obs' }], inf.partidas);
      tabla('Visitas (jornadas)', inf.columnas, inf.filas);
      tabla('Avances y observaciones', [{ titulo: 'Fecha', valor: 'fecha', fmt: 'fecha' }, { titulo: 'Avance', valor: a => a.porcentaje != null ? a.porcentaje + '%' : '' }, { titulo: 'Detalle', valor: 'texto' }], inf.avances);
      tabla('Bitácora de terreno', [{ titulo: 'Fecha', valor: 'fecha', fmt: 'fecha' }, { titulo: 'Actividades', valor: 'actividades' }, { titulo: 'Entregas', valor: 'entregas' }, { titulo: 'Mediciones', valor: 'mediciones' }, { titulo: 'Problemas', valor: 'problemas' }, { titulo: 'Pendientes', valor: b => b.pendientes ? b.pendientes + (b.pendienteResuelto ? ' [RESUELTO]' : '') : '' }, { titulo: 'Fotos', valor: b => (b.fotoIds || []).length, num: true }], inf.bits);
    } else if (st.tipo === 'cumplimiento') {
      tabla('Cumplimiento por obra', [{ titulo: 'Obra', valor: 'obra' }, { titulo: 'Compromisos', valor: 'total', num: true }, { titulo: 'Vencidos', valor: 'evaluables', num: true },
        { titulo: 'Cumplidos', valor: 'cumplidos', num: true }, { titulo: '% cumplimiento', valor: x => x.pct == null ? '-' : x.pct + '%', num: true }, { titulo: '% en plazo', valor: x => x.pctPlazo == null ? '-' : x.pctPlazo + '%', num: true },
        { titulo: 'Atrasados', valor: 'atrasados', num: true }, { titulo: 'Incumplidos', valor: 'incumplidos', num: true }], inf.porObra);
      tabla('Detalle de compromisos', inf.columnas, inf.filas);
      tabla('Motivos de incumplimiento y bloqueo', [{ titulo: 'Fecha', valor: 'fechaLimite', fmt: 'fecha' }, { titulo: 'Obra', valor: c => nom(S, c.obraId) }, { titulo: 'Actividad', valor: 'titulo' },
        { titulo: 'Estado', valor: c => root.OC.plan.ESTADOS[c.estado].nombre }, { titulo: 'Motivo', valor: c => c.motivo || c.motivoBloqueo || '' }, { titulo: 'Nueva fecha', valor: c => C.fechaCorta(c.nuevaFecha) }], inf.motivos);
      doc.setFontSize(8); doc.setTextColor(110, 120, 130);
      doc.text(pdfTxt('Cumplimiento = compromisos cumplidos / compromisos con fecha límite vencida o cerrados en el período. Un compromiso incumplido queda registrado en su fecha y su continuación se evalúa en la nueva fecha comprometida.'), M, Math.min(y, H - 18), { maxWidth: W - 2 * M });
    } else if (st.tipo === 'fotos') {
      tabla('Índice de fotografías', inf.columnas, inf.filas);
      // 2 fotografías por página
      for (let i = 0; i < inf.filas.length; i++) {
        const f = inf.filas[i];
        if (i % 2 === 0) { doc.addPage(); y = 14; }
        const caja = (H - 14 - 14) / 2 - 4, maxW = W - 2 * M, maxH = caja - 12;
        const esc = Math.min(maxW / f.ancho, maxH / f.alto), iw = f.ancho * esc, ih = f.alto * esc;
        const data = await blobADataURL(f.blob);
        doc.addImage(data, 'JPEG', M + (maxW - iw) / 2, y, iw, ih, undefined, 'MEDIUM');
        doc.setFontSize(9); doc.setTextColor(20, 26, 34); doc.setFont('helvetica', 'bold');
        doc.text(pdfTxt((i + 1) + '. ' + nom(S, f.obraId) + ' - ' + C.fechaCorta(f.fecha)), M, y + ih + 5);
        doc.setFont('helvetica', 'normal'); doc.setTextColor(80, 90, 100);
        if (f.descripcion) doc.text(pdfTxt(f.descripcion), M, y + ih + 9.5, { maxWidth: maxW });
        y += caja + 4;
      }
    } else {
      const pie = st.tipo === 'asistencia' ? ['Total', '', inf.filas.length + ' jornadas', '', '', '', (inf.filas.reduce((s, j) => s + (j.horas || 0), 0)).toFixed(2).replace('.', ','), '', ''] : null;
      tabla(null, inf.columnas, inf.filas, { pie });
    }

    // Pie de página
    const n = doc.getNumberOfPages();
    for (let p = 1; p <= n; p++) {
      doc.setPage(p); doc.setFontSize(7.5); doc.setTextColor(140, 148, 158);
      doc.text('OBRA CONTROL · ' + pdfTxt(inf.titulo), M, H - 6); doc.text('Página ' + p + ' de ' + n, W - M, H - 6, { align: 'right' });
    }
    const nombre = 'obra-control_' + st.tipo + (st.obra ? '_' + nom(S, st.obra).replace(/\s+/g, '-') : '') + '_' + sufijo(st) + '.pdf';
    return { blob: doc.output('blob'), nombre };
  }

  root.OC.reports = { TIPOS, generar, exportarCSV, exportarPDF, exportarTabla, valorCelda, cargarJsPDF };
})(self);
