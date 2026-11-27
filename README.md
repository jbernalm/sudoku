# Sudoku

Sudoku personal para el móvil. Es una PWA: se instala desde Chrome y funciona sin conexión.

## Archivos

| Archivo | Qué hace |
|---|---|
| `index.html` | Estructura de la pantalla |
| `styles.css` | Aspecto (incluye modo oscuro automático) |
| `engine.js` | Genera y resuelve sudokus (solución única garantizada) |
| `app.js` | Interacción: tablero, notas, deshacer, pistas, cronómetro, guardado |
| `sw.js` | Guarda la app en el móvil para usarla sin internet |
| `manifest.webmanifest` + `icons/` | Nombre, icono y modo pantalla completa |

## Publicar en GitHub Pages (una sola vez)

1. Crea una cuenta en github.com.
2. Pulsa **New repository**, llámalo `sudoku`, márcalo como **Public** y créalo.
3. En el repositorio: **Add file → Upload files** y arrastra todos los archivos y la carpeta `icons`. Pulsa **Commit changes**.
4. Ve a **Settings → Pages**. En *Source* elige **Deploy from a branch**, rama `main`, carpeta `/ (root)` y pulsa **Save**.
5. Espera 1–2 minutos. La app estará en `https://TU-USUARIO.github.io/sudoku/`.

## Instalar en Android

1. Abre esa dirección en **Chrome**.
2. Menú **⋮ → Instalar aplicación** (o *Añadir a pantalla de inicio*).
3. Ábrela una vez con internet. A partir de ahí funciona sin conexión.

## Actualizar la app

1. Sube los archivos modificados al repositorio.
2. En `sw.js`, cambia `const VERSION = 'v1'` por `'v2'`, `'v3'`… cada vez que cambies algo.
3. El móvil descargará la versión nueva la próxima vez que abras la app con internet (puede hacer falta cerrarla y abrirla dos veces).

La partida en curso y los mejores tiempos se guardan en el propio móvil. Si borras los datos de Chrome, se pierden.
