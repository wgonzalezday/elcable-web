// Busca notas en fuentes con licencia abierta y las guarda como borradores.
// No publica, no reescribe los textos y no copia fotos.
// Uso: node bot/buscar-notas.mjs [--max N]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { appendFile } from 'node:fs/promises';
import * as cheerio from 'cheerio';
import TurndownService from 'turndown';

const NOTAS = new URL('../src/content/notas/', import.meta.url);
const VISTAS = new URL('./vistas.json', import.meta.url);
const PAUSA = 10_000; // Crawl-delay que piden los robots.txt de ambas fuentes
const i = process.argv.indexOf('--max');
const tope = i > 0 ? Number(process.argv[i + 1]) : Infinity;

const vistas = existsSync(VISTAS) ? JSON.parse(readFileSync(VISTAS, 'utf8')) : [];
const yaVistas = new Set(vistas);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Error que descarta la nota para siempre, a diferencia de una falla de red. */
class Descartada extends Error {}

async function bajar(url) {
  const r = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; LectorDeNoticias/1.0)' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status} en ${url}`);
  return r.text();
}

// --- Conversión a Markdown ---

const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', emDelimiter: '*' });
const escaparBase = td.escape.bind(td);
// Un "<" literal no debe volver a ser HTML dentro de la nota.
td.escape = (t) => escaparBase(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;');

function aMarkdown(html, base) {
  const $ = cheerio.load(html, null, false);
  // Epígrafes sueltos: un bloque sin hijos cuyo texto repite el alt de una foto.
  const alts = new Set($('img').map((_, i) => limpiar($(i).attr('alt'))).get().filter(Boolean));
  $('p, div, span, em, small').filter((_, e) => alts.has(limpiar($(e).text())) && !$(e).find('img').length).remove();
  $('script, style, noscript, iframe, object, embed, form, svg, img, picture, video, audio, figure, .wp-caption, .originally-published, .tagline').remove();
  $('a').each((_, a) => {
    let url;
    try { url = new URL($(a).attr('href') ?? '', base); } catch { /* enlace inválido */ }
    if (!url || !['http:', 'https:'].includes(url.protocol) || !$(a).text().trim()) $(a).replaceWith($(a).contents());
    else { for (const k of Object.keys(a.attribs)) $(a).removeAttr(k); $(a).attr('href', url.href); }
  });
  $('h1').each((_, h) => { h.tagName = 'h2'; });
  return { texto: $.text().replace(/\s+/g, ' ').trim(), md: td.turndown($.html()).replace(/\u00a0/g, ' ').trim() };
}

// --- Fuentes ---

const SECCIONES_AR = [
  [/^\/cultura|\/cultura(\/|$)/, 'cultura'],
  [/^\/(cancilleria|relaciones-exteriores)|exterior/, 'mundo'],
  [/^\/(justicia|seguridad|ministerio-seguridad)/, 'justicia'],
  [/^\/(economia|produccion|trabajo|desregulacion)/, 'economia'],
  [/^\/(salud|capital-humano|educacion|anmat|jefatura\/turismo)/, 'sociedad'],
];

/** Lee un canal RSS y descarta lo que tenga más de cuatro días. */
async function leerRss(url) {
  const $ = cheerio.load(await bajar(url), { xml: true });
  const items = $('item').map((_, x) => {
    const t = (campo) => $(x).children(campo).text().trim();
    return { url: t('guid[isPermaLink="true"]') || t('link'), titulo: t('title'), bajada: t('description'), fecha: t('pubDate'), autor: t('author'), html: t('content\\:encoded') };
  }).get();
  if (!items.length) throw new Error('el canal RSS vino vacío: puede haber cambiado');
  return items.filter((x) => !(Date.now() - new Date(x.fecha) > 4 * 864e5));
}

const FUENTES = [
  {
    // "Todo el contenido producido por Agência Brasil puede ser reproducido
    // gratuitamente siempre que se cite la fuente." No cubre lo de otras agencias.
    nombre: 'Agência Brasil',
    porCorrida: 2,
    licencia: ['Reproducción gratuita citando la fuente', 'https://agenciabrasil.ebc.com.br/es/acerca'],
    listar: () => leerRss('https://agenciabrasil.ebc.com.br/es/rss/ultimasnoticias/feed.xml'),
    async leer(item) {
      const $ = cheerio.load(await bajar(item.url));
      const firma = limpiar($('.autor-noticia').first().text());
      if (!/Agência Brasil/i.test(firma)) throw new Descartada(`firma ajena a Agência Brasil (${firma || 'sin firma'})`);
      const cuerpo = $('.conteudo-noticia').first();
      cuerpo.find('.noticias-relacionadas, .footer-noticia').remove();
      cuerpo.find('h3').filter((_, h) => /^not[ií]cias relacionadas/i.test($(h).text().trim())).each((_, h) => { $(h).next('ul').remove(); $(h).remove(); });
      return {
        titulo: item.titulo, bajada: $('.linha-fina-noticia').first().text(), fecha: item.fecha, seccion: 'mundo', volanta: 'Agência Brasil',
        autor: limpiar(firma.split(/\s[–-]\s/)[0]), html: cuerpo.html() ?? '',
      };
    },
  },
  {
    // "Nos encantará que uses, promociones o readaptes nuestro contenido", con
    // mención de Noticias ONU y enlace. No cubre fotos, gráficos, audio ni video.
    nombre: 'Noticias ONU',
    porCorrida: 3,
    licencia: ['Uso autorizado con mención y enlace', 'https://news.un.org/es/content/navigate-news'],
    listar: () => leerRss('https://news.un.org/feed/subscribe/es/news/all/rss.xml'),
    async leer(item) {
      const $ = cheerio.load(await bajar(item.url));
      return {
        ...item, seccion: 'mundo', volanta: 'Noticias ONU', autor: 'Noticias ONU',
        html: $('.field--name-field-text-column').map((_, x) => $(x).html()).get().join('\n'),
      };
    },
  },
  {
    // CC BY 4.0 sólo para lo firmado por SINC, y nunca como contenido mayoritario
    // de otra publicación: por eso el tope es de una nota por corrida.
    nombre: 'SINC',
    porCorrida: 1,
    licencia: ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/deed.es'],
    listar: () => leerRss('https://www.agenciasinc.es/feed/Noticias'),
    async leer(item) {
      const $ = cheerio.load(await bajar(item.url));
      const pie = limpiar($('.bm-article_fuente_block').text());
      if (!/Fuente:?\s*SINC\b/i.test(pie) || !/Creative Commons/i.test(pie)) throw new Descartada(`no figura como contenido propio de SINC (${pie.slice(0, 80) || 'sin dato'})`);
      return { ...item, seccion: 'sociedad', volanta: 'Ciencia', autor: item.autor || 'SINC' };
    },
  },
  {
    nombre: 'Argentina.gob.ar',
    porCorrida: 5,
    licencia: ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/deed.es'],
    async listar() {
      const $ = cheerio.load(await bajar('https://www.argentina.gob.ar/noticias'));
      const items = $('a.panel[href^="/noticias/"]').map((_, a) => ({ url: new URL($(a).attr('href'), 'https://www.argentina.gob.ar').href })).get();
      if (!items.length) throw new Error('el listado vino vacío: puede haber cambiado la página');
      return items;
    },
    async leer({ url }) {
      const $ = cheerio.load(await bajar(url));
      const migas = $('.breadcrumb a[itemprop="item"]').map((_, a) => ({ href: $(a).attr('href'), nombre: $(a).text().trim() })).get().filter((m) => m.href !== '/');
      const cuerpo = $('article .content_format .pane-texto .pane-content').map((_, p) => $(p).html()).get().join('\n');
      return {
        titulo: $('article h1').first().text(),
        bajada: $('.news__lead').first().text(),
        fecha: $('meta[property="article:published_time"]').attr('content'),
        seccion: SECCIONES_AR.find(([re]) => migas.some((m) => re.test(m.href)))?.[1] ?? 'politica',
        autor: migas[0]?.nombre || 'Argentina.gob.ar',
        oficial: true,
        volanta: 'Comunicado oficial',
        html: cuerpo,
      };
    },
  },
  {
    nombre: 'Global Voices en Español',
    porCorrida: 1,
    licencia: ['CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/deed.es'],
    listar: () => leerRss('https://es.globalvoices.org/feed/'),
    async leer(item) {
      // El feed sólo nombra a quien tradujo; la autoría completa está en la página.
      const $ = cheerio.load(await bajar(item.url));
      const creditos = $('.postfooter-credits .contributor-name').map((_, c) => ({
        rol: $(c).find('.credit-label').text(), nombre: $(c).find('.user-link').text().trim(),
      })).get().filter((c) => c.nombre);
      const autores = creditos.filter((c) => !/traduc/i.test(c.rol)).map((c) => c.nombre);
      const traductores = creditos.filter((c) => /traduc/i.test(c.rol)).map((c) => c.nombre);
      if (!autores.length) throw new Descartada('no se pudo identificar la autoría');
      if (!/creativecommons\.org\/licenses\/by\/3\.0/.test($('.postfooter-credits .license a').attr('href') ?? '')) throw new Descartada('sin licencia CC BY 3.0 a la vista');
      return { ...item, seccion: 'mundo', autor: autores.join(', '), traduccion: traductores.join(', ') || undefined };
    },
  },
];

// Señales de que el texto es de un tercero o tiene otra licencia.
const AJENA = /acuerdo (para|de) (compartir|colaboraci[oó]n|contenido|republicaci[oó]n)|content[- ]sharing|(public[oó]|publicad[oa]|apareci[oó]) (originalmente|por primera vez) en|(se )?(reproduce|republica)\w* (aqu[ií] )?con (permiso|autorizaci[oó]n)|derechos reservados|copyright|©/i;

// --- Guardado ---

const limpiar = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
const recortar = (s, n) => (s.length <= n ? s : `${s.slice(0, s.lastIndexOf(' ', n))}…`);

function guardar(fuente, url, n) {
  const { texto, md } = aMarkdown(n.html, url);
  if (AJENA.test(texto)) throw new Descartada('contenido de terceros o con otra licencia');
  if (texto.length < 300) throw new Descartada('texto demasiado corto');
  const fecha = new Date(n.fecha);
  const titulo = limpiar(n.titulo);
  if (!titulo || Number.isNaN(+fecha)) throw new Error('falta título o fecha: puede haber cambiado la página');

  const final = new URL(url).pathname.split('/').filter(Boolean).at(-1) ?? '';
  const slug = (/^\d*$/.test(final) ? titulo : final).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 100).replace(/^-|-$/g, '');
  if (!slug) throw new Descartada('dirección sin nombre utilizable');
  let id = slug;
  for (let k = 2; existsSync(new URL(`${id}.md`, NOTAS)); k++) id = `${slug}-${k}`;

  const y = JSON.stringify; // una cadena JSON es una cadena YAML válida
  writeFileSync(new URL(`${id}.md`, NOTAS), `${[
    '---',
    'borrador: true  # cambiar a false para publicar',
    `titulo: ${y(titulo)}`,
    ...(n.volanta ? [`volanta: ${y(n.volanta)}`] : []),
    `bajada: ${y(limpiar(cheerio.load(n.bajada ?? '').text()) || recortar(texto, 220))}`,
    `seccion: ${n.seccion}`,
    `fecha: ${fecha.toISOString()}`,
    `autor: ${y(limpiar(n.autor))}`,
    'fuente:',
    `  nombre: ${y(fuente.nombre)}`,
    `  url: ${y(url)}`,
    `  licencia: ${y(fuente.licencia[0])}`,
    `  licenciaUrl: ${y(fuente.licencia[1])}`,
    ...(n.traduccion ? [`  traduccion: ${y(limpiar(n.traduccion))}`] : []),
    `  oficial: ${Boolean(n.oficial)}`,
    '---',
  ].join('\n')}\n\n${md}\n`);
  return { id, titulo, seccion: n.seccion, fuente: fuente.nombre };
}

async function recorrer(fuente) {
  const nuevas = [], avisos = [];
  try {
    const items = await fuente.listar();
    for (const item of items.filter((x) => !yaVistas.has(x.url))) {
      if (nuevas.length >= Math.min(fuente.porCorrida, tope)) break;
      await esperar(PAUSA);
      try {
        nuevas.push(guardar(fuente, item.url, await fuente.leer(item)));
        vistas.push(item.url);
      } catch (e) {
        if (e instanceof Descartada) vistas.push(item.url);
        avisos.push({ error: !(e instanceof Descartada), texto: `${item.url}: ${e.message}` });
      }
    }
  } catch (e) {
    avisos.push({ error: true, texto: `${fuente.nombre}: ${e.message}` });
  }
  return { nuevas, avisos };
}

const resultados = await Promise.all(FUENTES.map(recorrer));
const nuevas = resultados.flatMap((r) => r.nuevas), avisos = resultados.flatMap((r) => r.avisos);
writeFileSync(VISTAS, `${JSON.stringify(vistas.slice(-3000), null, 1)}\n`);

const { GITHUB_REPOSITORY: repo, GITHUB_REF_NAME: rama, GITHUB_STEP_SUMMARY: resumen } = process.env;
const seguro = (s) => s.replace(/[[\]<>]/g, '');
const informe = [
  `## ${nuevas.length} borradores nuevos`,
  ...nuevas.map((n) => `- ${repo ? `[${seguro(n.titulo)}](https://github.com/${repo}/edit/${rama}/src/content/notas/${n.id}.md)` : n.titulo} (${n.seccion}, ${n.fuente})`),
  ...(avisos.length ? ['', '### Descartadas y errores', ...avisos.map((a) => `- ${a.error ? 'ERROR ' : ''}${a.texto}`)] : []),
].join('\n');
console.log(informe);
if (resumen) await appendFile(resumen, `${informe}\n`);
if (avisos.some((a) => a.error)) process.exitCode = 1; // GitHub avisa por correo si algo falló
