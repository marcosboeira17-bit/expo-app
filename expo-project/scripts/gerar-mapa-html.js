/*
 * Gera src/mapa/mapaHtml.generated.ts a partir dos arquivos de mapa-web/.
 * Rode de novo quando mudar mapa-web/mapa-ruas.js (copiado do web:
 * Si_asp.net_mvc/wwwroot/js/mapa/mapa-ruas.js):
 *   node scripts/gerar-mapa-html.js
 */
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const pasta = path.join(raiz, 'mapa-web');
const ler = (nome) => fs.readFileSync(path.join(pasta, nome), 'utf8');

// Impede que um "</script" dentro do JS feche a tag antes da hora.
const seguro = (js) => js.replace(/<\/script/gi, '<\\/script');

const fontes = {};
for (const arquivo of fs.readdirSync(path.join(pasta, 'fontes'))) {
  const m = arquivo.match(/^(\d+-\d+)\.pbf\.gz$/);
  if (m) fontes[m[1]] = fs.readFileSync(path.join(pasta, 'fontes', arquivo)).toString('base64');
}

const html = ler('pagina.html')
  .replace('/*CSS_MAPLIBRE*/', () => ler('maplibre-gl.css'))
  .replace('/*JS_MAPLIBRE*/', () => seguro(ler('maplibre-gl.js')))
  .replace('/*JS_MAPA_RUAS*/', () => seguro(ler('mapa-ruas.js')))
  .replace('/*FONTES*/', () => JSON.stringify(fontes));

const saida = path.join(raiz, 'src', 'mapa', 'mapaHtml.generated.ts');
fs.mkdirSync(path.dirname(saida), { recursive: true });
fs.writeFileSync(
  saida,
  '// Arquivo gerado por scripts/gerar-mapa-html.js. Não edite à mão.\n' +
    '// MapLibre GL JS (BSD-3), fontes Noto Sans (OFL), dados © OpenStreetMap (ODbL).\n' +
    '/* eslint-disable */\n' +
    'export const MAPA_HTML: string = ' + JSON.stringify(html) + ';\n'
);
console.log('Gerado', path.relative(raiz, saida), Math.round(html.length / 1024) + ' KB');
