/* OBRA CONTROL — capa de datos IndexedDB.
   Las migraciones solo AGREGAN almacenes/índices: nunca borran datos al actualizar la app. */
(function (root) {
  'use strict';
  const DB_NAME = 'obra-control';
  const DB_VERSION = 2;
  const STORES = ['obras', 'jornadas', 'pagos', 'bitacora', 'fotos', 'tarifas', 'actividad', 'meta', 'compromisos'];
  let _db = null;

  function abrir() {
    if (_db) return Promise.resolve(_db);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = req.result, old = e.oldVersion;
        if (old < 1) {
          db.createObjectStore('obras', { keyPath: 'id' });
          const j = db.createObjectStore('jornadas', { keyPath: 'id' }); j.createIndex('fecha', 'fecha');
          const p = db.createObjectStore('pagos', { keyPath: 'id' }); p.createIndex('fecha', 'fecha');
          const b = db.createObjectStore('bitacora', { keyPath: 'id' }); b.createIndex('fecha', 'fecha'); b.createIndex('obraId', 'obraId');
          const f = db.createObjectStore('fotos', { keyPath: 'id' }); f.createIndex('bitacoraId', 'bitacoraId');
          db.createObjectStore('tarifas', { keyPath: 'id' });
          const a = db.createObjectStore('actividad', { keyPath: 'id' }); a.createIndex('ts', 'ts');
          db.createObjectStore('meta', { keyPath: 'clave' });
        }
        if (old < 2) {
          // v1.2: Planificación y cumplimiento (solo agrega un almacén; no toca los existentes)
          const c = db.createObjectStore('compromisos', { keyPath: 'id' }); c.createIndex('obraId', 'obraId'); c.createIndex('fechaLimite', 'fechaLimite');
        }
        // Futuras versiones: if (old < 3) { ... solo agregar ... }
      };
      req.onsuccess = () => {
        _db = req.result;
        _db.onversionchange = () => { _db.close(); _db = null; };
        resolve(_db);
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Cierre otras pestañas de OBRA CONTROL para actualizar la base de datos'));
    });
  }

  function prom(req) { return new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); }); }

  async function tx(stores, modo, fn) {
    const db = await abrir();
    return new Promise((resolve, reject) => {
      const t = db.transaction(stores, modo);
      let resultado;
      Promise.resolve(fn(t)).then(r => { resultado = r; }).catch(err => { try { t.abort(); } catch (_) {} reject(err); });
      t.oncomplete = () => resolve(resultado);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('Transacción cancelada'));
    });
  }

  const get = (store, id) => tx([store], 'readonly', t => prom(t.objectStore(store).get(id)));
  const getAll = (store) => tx([store], 'readonly', t => prom(t.objectStore(store).getAll()));
  const put = (store, obj) => tx([store], 'readwrite', t => prom(t.objectStore(store).put(obj)));
  const del = (store, id) => tx([store], 'readwrite', t => prom(t.objectStore(store).delete(id)));
  const porIndice = (store, indice, valor) => tx([store], 'readonly', t => prom(t.objectStore(store).index(indice).getAll(valor)));

  async function registrarActividad(tipo, texto, ref) {
    const C = root.OC.core;
    await put('actividad', { id: C.uid('act'), ts: new Date().toISOString(), tipo, texto, ref: ref || null });
  }
  async function ultimasActividades(n = 10) {
    const db = await abrir();
    return new Promise((resolve, reject) => {
      const out = [];
      const req = db.transaction('actividad').objectStore('actividad').index('ts').openCursor(null, 'prev');
      req.onsuccess = () => { const c = req.result; if (c && out.length < n) { out.push(c.value); c.continue(); } else resolve(out); };
      req.onerror = () => reject(req.error);
    });
  }

  async function inicializar() {
    const C = root.OC.core;
    await abrir();
    const sem = await get('meta', 'semilla');
    if (!sem) {
      const ahora = new Date().toISOString();
      await tx(['obras', 'tarifas', 'meta', 'actividad'], 'readwrite', t => {
        for (const o of C.OBRAS_INICIALES) {
          t.objectStore('obras').put({ ...o, responsable: '', estado: 'activa', fechaInicio: C.FECHA_INICIO, fechaCierre: null,
            partidas: [], avances: [], observaciones: '', creada: ahora, actualizada: ahora });
        }
        for (const ta of C.TARIFAS_INICIALES) t.objectStore('tarifas').put({ ...ta, creada: ahora });
        t.objectStore('meta').put({ clave: 'semilla', valor: ahora, version: 1 });
        t.objectStore('actividad').put({ id: C.uid('act'), ts: ahora, tipo: 'sistema', texto: 'Base de datos creada con 3 obras iniciales' });
      });
    }
    // Solicita almacenamiento persistente (evita que Android borre datos por falta de espacio)
    let persistente = false;
    try { if (navigator.storage && navigator.storage.persist) persistente = await navigator.storage.persisted() || await navigator.storage.persist(); } catch (_) {}
    return { persistente };
  }

  // ---------- Respaldo completo (incluye fotografías) ----------
  function blobABase64(blob) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
  }
  async function base64ABlob(dataUrl) { const r = await fetch(dataUrl); return r.blob(); }

  async function exportarTodo(progreso) {
    const datos = {};
    for (const s of STORES) if (s !== 'fotos') datos[s] = await getAll(s);
    const fotos = await getAll('fotos');
    datos.fotos = [];
    let i = 0;
    for (const f of fotos) {
      datos.fotos.push({ ...f, blob: await blobABase64(f.blob), miniatura: f.miniatura ? await blobABase64(f.miniatura) : null });
      if (progreso) progreso(++i, fotos.length);
    }
    return { app: 'OBRA CONTROL', formato: 1, dbVersion: DB_VERSION, exportado: new Date().toISOString(), datos };
  }

  async function importarTodo(respaldo, modo) {
    if (!respaldo || respaldo.app !== 'OBRA CONTROL' || !respaldo.datos) throw new Error('El archivo no es un respaldo válido de OBRA CONTROL');
    const d = respaldo.datos;
    // Convertir fotos antes de abrir la transacción (las transacciones IDB no pueden esperar fetch)
    const fotos = [];
    for (const f of (d.fotos || [])) {
      fotos.push({ ...f, blob: await base64ABlob(f.blob), miniatura: f.miniatura ? await base64ABlob(f.miniatura) : null });
    }
    const cont = {};
    await tx(STORES, 'readwrite', t => {
      if (modo === 'reemplazar') for (const s of STORES) t.objectStore(s).clear();
      for (const s of STORES) {
        const lista = s === 'fotos' ? fotos : (d[s] || []);
        cont[s] = lista.length;
        for (const obj of lista) t.objectStore(s).put(obj);
      }
    });
    return cont;
  }

  async function borrarTodo() {
    await tx(STORES, 'readwrite', t => { for (const s of STORES) t.objectStore(s).clear(); });
  }

  async function estimarUso() {
    try { if (navigator.storage && navigator.storage.estimate) return await navigator.storage.estimate(); } catch (_) {}
    return null;
  }

  root.OC = root.OC || {};
  root.OC.db = { abrir, tx, prom, get, getAll, put, del, porIndice, registrarActividad, ultimasActividades, inicializar,
    exportarTodo, importarTodo, borrarTodo, estimarUso, STORES, DB_NAME };
})(self);
