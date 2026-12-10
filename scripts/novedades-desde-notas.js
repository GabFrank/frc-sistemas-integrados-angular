/**
 * Arma `src/app/shared/novedades/novedades.data.ts` con las notas de la release de GitHub de esta versión,
 * para que el desktop le muestre a los ADMIN qué trae la versión que se acaba de instalar.
 *
 * Uso (release.yml, solo beta y stable): node scripts/novedades-desde-notas.js <version> <archivo-con-el-body>
 *
 * Nunca corta la release: un body raro o ilegible deja el archivo con `null` (sin diálogo) y sale con 0.
 * Un instalador sin novedades es mejor que una release publicada sin instaladores.
 */
const fs = require('fs');
const path = require('path');

const DESTINO = path.join(__dirname, '..', 'src', 'app', 'shared', 'novedades', 'novedades.data.ts');
const SECCIONES = { 'Features': 'nuevo', 'Bug Fixes': 'corregido' };

/** Limpia un ítem de semantic-release: `**scope:** texto ([hash](url)), closes [#1](url)` → `scope: texto`. */
function limpiarItem(linea) {
  return linea
    .replace(/,\s*closes\s.*$/is, '')
    .replace(/\s*\(\[[^\]]*\]\([^)]*\)\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .trim();
}

/** `{ nuevo, corregido }` del body markdown de la release; listas vacías si no hay esas secciones. */
function parsear(body) {
  const salida = { nuevo: [], corregido: [] };
  let actual = null;
  for (const linea of String(body || '').split(/\r?\n/)) {
    const titulo = linea.match(/^#{2,4}\s+(.+?)\s*$/);
    if (titulo) {
      actual = SECCIONES[titulo[1]] || null;
      continue;
    }
    const item = linea.match(/^\s*[*-]\s+(.+)$/s);
    if (actual && item) {
      const texto = limpiarItem(item[1]);
      if (texto && !salida[actual].includes(texto)) salida[actual].push(texto);
    }
  }
  return salida;
}

/**
 * Contenido del .ts. JSON.stringify escapa backticks, `${}` y comillas, pero deja U+2028/U+2029 crudos,
 * y TypeScript los toma como fin de línea dentro del string: se escapan aparte.
 */
function contenidoTs(novedades) {
  const json = novedades
    ? JSON.stringify(novedades, null, 2).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
    : 'null';
  return (
    '// Lo reescribe scripts/novedades-desde-notas.js en el build de cada release beta/stable: no editar a mano.\n' +
    "import { Novedades } from './novedades.model';\n\n" +
    `export const NOVEDADES: Novedades | null = ${json};\n`
  );
}

/** Novedades de la versión, o null si no hay nada que mostrar. */
function novedadesDe(version, body) {
  const { nuevo, corregido } = parsear(body);
  if (!version || (nuevo.length === 0 && corregido.length === 0)) return null;
  return { version, nuevo, corregido };
}

function escribir(destino, novedades) {
  const tmp = `${destino}.tmp`;
  fs.writeFileSync(tmp, contenidoTs(novedades), 'utf8');
  fs.renameSync(tmp, destino);
}

if (require.main === module) {
  const [version, archivo] = process.argv.slice(2);
  try {
    const novedades = novedadesDe(version, fs.readFileSync(archivo, 'utf8'));
    escribir(DESTINO, novedades);
    if (novedades) {
      console.log(`Novedades ${version}: ${novedades.nuevo.length} nuevas, ${novedades.corregido.length} corregidas`);
    } else {
      console.log(`::warning::La release ${version} no trae Features ni Bug Fixes: el desktop no mostrará novedades`);
    }
  } catch (e) {
    try { escribir(DESTINO, null); } catch (_) { /* el archivo versionado ya tiene null */ }
    console.log(`::warning::No se pudieron armar las novedades de ${version}: ${e && e.message}`);
  }
  process.exit(0);
}

module.exports = { parsear, novedadesDe, contenidoTs };
