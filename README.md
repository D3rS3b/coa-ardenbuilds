# Arden Builds

Archivo navegable de las **128 builds de la comunidad de Conquest of Azeroth** (Project Ascension), con guías completas, árboles de talentos interactivos y tooltips de habilidades.

CoA Build Hub (coabuildhub.com) dejó de funcionar, y Project Ascension cerró sus reinos de WoW el 4-5 de septiembre de 2026. Esta web conserva las builds como referencia histórica.

## Funciones

- Listado de builds con filtros por clase, rol y tipo de contenido, búsqueda y ordenación.
- Página de cada build: guía por secciones (resumen, rotación, estadísticas, macros…), árbol de talentos con los puntos asignados, tooltips de habilidades, comentarios y builds similares.
- Explorador de los árboles de talentos completos de las 21 clases.
- Botón para copiar la cadena de talentos y los bloques de macros.

## Estructura

| Ruta | Contenido |
|---|---|
| `index.html`, `assets/` | Web estática (HTML, CSS y JS sin dependencias ni compilación) |
| `assets/coa-builder-icon.webp`, `assets/coa-icons.css` | Sprite de iconos y su mapa de posiciones |
| `assets/icons/` | Iconos que no estaban en el sprite, descargados de wow.zamimg.com |
| `assets/classes/` | Iconos de 7 clases que no estaban en el sprite, obtenidos de ardenwow.com |
| `data/index.json` | Clases y metadatos de todas las builds |
| `data/builds/<id>.json` | Guía, talentos y comentarios de cada build |
| `data/classes/<clase>.json` | Árboles de talentos y base de habilidades de cada clase |
| `scripts/build-data.mjs` | Script que genera `data/` desde el archivo original |

## Regenerar los datos

```bash
git clone https://github.com/f3rr311/CoA-Databank
node scripts/build-data.mjs CoA-Databank/coabuildhub --fetch-icons
```

## Probar en local

```bash
npx http-server . -p 5173
```

## Créditos

- Datos: captura pública de coabuildhub.com del 31-07-2026, publicada en [f3rr311/CoA-Databank](https://github.com/f3rr311/CoA-Databank).
- Cada guía pertenece a su autor, indicado en la build.
- Proyecto sin ánimo de lucro, no afiliado a Project Ascension, CoA Build Hub ni Blizzard Entertainment. World of Warcraft y sus iconos son marcas de Blizzard Entertainment.
