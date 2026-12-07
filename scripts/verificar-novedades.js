/**
 * Verifica scripts/novedades-desde-notas.js sin publicar nada: corre en el CI de cada PR.
 * Lo que importa es que el .ts generado siempre compile: si no, la release beta/stable sale sin instaladores.
 */
const assert = require('assert');
const ts = require('typescript');
const { parsear, novedadesDe, contenidoTs } = require('./novedades-desde-notas');

/** Transpila el .ts generado, falla si tiene errores de sintaxis y devuelve el NOVEDADES que exporta. */
function evaluar(codigo) {
  const out = ts.transpileModule(codigo, {
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 },
  });
  assert.deepStrictEqual((out.diagnostics || []).map((d) => d.messageText), [], 'el .ts generado no compila');
  const exp = {};
  new Function('exports', 'require', out.outputText)(exp, () => ({}));
  return exp.NOVEDADES;
}

// Recorte real del body de la v4.12.0.
const BODY = `# [4.12.0](https://github.com/GabFrank/frc-sistemas-integrados-angular/compare/v4.11.1...v4.12.0) (2026-12-07)


### Bug Fixes

* **activos:** «Vehículo por sucursal» filtra por el bien elegido ([44de030](https://github.com/x/commit/44de030f)), closes [franco-system-backend-servidor#673](https://github.com/franco-system-backend-servidor/issues/673) [#774](https://github.com/x/issues/774)
* **factura:** elegir el país del cliente extranjero en la factura ([#134](https://github.com/x/issues/134)) ([480e5db](https://github.com/x/commit/480e5db1))
* **factura:** elegir el país del cliente extranjero en la factura ([#134](https://github.com/x/issues/134)) ([7eeebf7](https://github.com/x/commit/7eeebf71))

### Features

* **financiero:** filtro por turno en Cajas ([abc1234](https://github.com/x/commit/abc1234))
* sin scope ([def5678](https://github.com/x/commit/def5678))

### Performance Improvements

* **pdv:** no entra ([1111111](https://github.com/x/commit/1111111))
`;

const p = parsear(BODY);
assert.deepStrictEqual(p.nuevo, ['financiero: filtro por turno en Cajas', 'sin scope']);
assert.deepStrictEqual(p.corregido, [
  'activos: «Vehículo por sucursal» filtra por el bien elegido',
  'factura: elegir el país del cliente extranjero en la factura',
]);

// El .ts generado compila y trae lo mismo.
const n = novedadesDe('4.12.0', BODY);
assert.deepStrictEqual(evaluar(contenidoTs(n)), { version: '4.12.0', ...p });

// Texto hostil para un template literal / string de TS.
const HOSTIL = '### Features\n\n* **x:** usa `backtick` y ${process.exit(1)} con "comillas" \'simples\' \\ barra \u2028 sep 🎉\r\n';
const h = novedadesDe('4.2.0-beta.17', HOSTIL);
assert.deepStrictEqual(evaluar(contenidoTs(h)).nuevo, [
  'x: usa `backtick` y ${process.exit(1)} con "comillas" \'simples\' \\ barra \u2028 sep 🎉',
]);

// Sin Features ni Bug Fixes (release solo de chore/refactor), sin body o sin versión: null, sin diálogo.
assert.strictEqual(novedadesDe('4.13.0', '### Code Refactoring\n\n* algo'), null);
assert.strictEqual(novedadesDe('4.13.0', ''), null);
assert.strictEqual(novedadesDe('', BODY), null);
assert.strictEqual(evaluar(contenidoTs(null)), null);

console.log('verificar:novedades OK');
