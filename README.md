# OBRA CONTROL v1.2.0

Aplicación web progresiva (PWA) para control de asistencia, bitácora de terreno, obras y remuneraciones.
HTML + CSS + JavaScript puro. Datos en IndexedDB del teléfono. Funciona sin conexión. Sin servicios de pago.

## Estructura

```
obra-control/
├── index.html              Aplicación
├── manifest.webmanifest    Datos de instalación (nombre, íconos, colores)
├── sw.js                   Service worker (modo offline, actualizaciones)
├── css/app.css             Estilos (tema oscuro técnico)
├── js/core.js              Reglas de negocio: tarifas, horas, saldos, validaciones
├── js/db.js                Base de datos IndexedDB, respaldo y restauración
├── js/reports.js           Informes CSV y PDF
├── js/app.js               Interfaz
├── vendor/                 jsPDF 2.5.2 + AutoTable 3.8.4 (licencia MIT, copia local)
└── icons/                  Íconos 192, 512 y maskable
```

## Publicar en GitHub Pages (gratis, HTTPS)

1. En github.com crea un repositorio **público** llamado `obra-control` (sin README).
2. **uploading an existing file** → arrastra desde el PC **todo el contenido** de esta carpeta
   (index.html, sw.js, manifest.webmanifest, .nojekyll y las carpetas css, js, vendor, icons) → **Commit changes**.
   `index.html` debe quedar en la raíz del repositorio, no dentro de otra carpeta.
3. **Settings → Pages → Source: Deploy from a branch → Branch: main / (root) → Save**.
4. Espera 1–2 minutos: `https://TU-USUARIO.github.io/obra-control/`

El código queda público; tus datos NO: viven solo en tu teléfono.

> Usa siempre la misma URL: los datos quedan asociados a ella.
> Si cambias de dirección, haz un respaldo antes y restáuralo en la nueva.

## Instalar en Android

1. Abre la URL en **Google Chrome**.
2. Menú ⋮ → **Instalar aplicación** (o "Agregar a pantalla principal").
3. Se crea el ícono OBRA CONTROL; se abre a pantalla completa y funciona sin internet.
4. La primera vez que tomes una foto, Chrome pedirá permiso de cámara: acéptalo.

## Actualizar la app

Sube los archivos nuevos al mismo repositorio. Cada versión nueva trae otro valor de `VERSION` en `sw.js`
(es lo que hace que el teléfono detecte la actualización).
La app mostrará "Hay una nueva versión disponible" → **Actualizar**. Los datos no se tocan:
viven en IndexedDB, separados del código; las migraciones de base de datos solo agregan.

## Respaldos

Respaldo → **Descargar respaldo completo** genera un `.json` con todo (incluidas las fotos).
Guárdalo en Google Drive una vez por semana. Desinstalar la app o "Borrar datos" de Chrome
elimina la información del teléfono: sin respaldo no se puede recuperar.

## Reglas de remuneración implementadas

- Una jornada por día; si visitas varias obras, se agregan a la misma jornada.
- Solo Puente Alto → $50.000. Cualquier otra obra, o Puente Alto + otra → $70.000.
- Cada jornada guarda congelada la tarifa con que se registró (id de tarifa incluido).
- Las tarifas nuevas tienen fecha de vigencia y no modifican jornadas existentes.
- Correcciones de jornadas y pagos exigen motivo y guardan el valor anterior.
- Anular conserva el registro y su historial.
- Saldo pendiente = total devengado − total recibido. Los pagos se aplican a las jornadas
  más antiguas primero para mostrar qué días están pagados, parciales o pendientes.

## Planificación y cumplimiento (v1.2)

- Compromisos por obra con fecha de inicio, fecha límite, responsable, descripción y dependencias.
- Estados: Programado, En ejecución, Cumplido, Incumplido y Bloqueado.
- No cumplido exige motivo y nueva fecha: el compromiso queda incumplido en su fecha y se crea su
  continuación enlazada, conservando la fecha original.
- Reprogramar (antes de vencer) exige motivo y guarda el historial; un compromiso vencido debe
  registrarse como no cumplido.
- Un compromiso no puede iniciarse ni cumplirse si sus dependencias no están cumplidas.
- Cumplimiento = cumplidos / compromisos vencidos o cerrados del período (también se informa % en plazo).
- Evidencia con fotografías y observaciones. Informe de cumplimiento PDF/CSV por obra y período.
- Base de datos v2: solo agrega el almacén `compromisos`; los datos existentes no se modifican.
