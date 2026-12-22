import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import * as hb from 'harfbuzzjs';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

const resolve = createRequire(import.meta.url).resolve;
const [archivo, mono] = await Promise.all([
  readFile(resolve('@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2')),
  readFile(resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2')),
]);
const colors = {
  dark: { bg: '#0B0710', edge: '#24131E', tube: '#FF2E9A', soft: '#FF8CC6', core: '#FFE1F0', text: '#F7E8F0', quiet: '#B69BA9', faint: '#2E1A27' },
  light: { bg: '#FFF8FB', edge: '#F0D9E5', tube: '#D4006E', soft: '#A90058', text: '#1E0E17', quiet: '#7A6070', faint: '#F1DCE7' },
};
const fallbackIcons = {
  kotlin: 'M2 2H22L12 12L22 22H2Z M2 22L12 12',
  linkedin: 'M3 8H7V21H3Z M5 3A1.5 1.5 0 1 0 5 6A1.5 1.5 0 1 0 5 3Z M10 8H14V10Q16 7 19 8Q22 9 22 13V21H18V14Q18 12 16 12Q14 12 14 15V21H10Z',
  repository: 'M5 3H20V20H5Q3 20 3 18V5Q3 3 5 3Z M3 17Q3 15 5 15H20 M7 6V10 M6 22H18',
  pin: 'M12 22Q4 14 4 9A8 8 0 0 1 20 9Q20 14 12 22Z M12 6A3 3 0 1 0 12 12A3 3 0 1 0 12 6Z',
  email: 'M2 5H22V19H2Z M2 5L12 13L22 5',
  generic: 'M12 2L22 8V16L12 22L2 16V8Z M2 8L12 14L22 8 M12 14V22',
};
export const xml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
})[char]);

export async function outlineFont(characters) {
  const subset = await subsetFont(archivo, characters, { targetFormat: 'sfnt', variationAxes: { wght: 760 } });
  const blob = new hb.Blob(subset.buffer.slice(subset.byteOffset, subset.byteOffset + subset.byteLength));
  const face = new hb.Face(blob);
  return new hb.Font(face);
}

export const rounded = (x, y, w, h, r) =>
  `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;

export class Card {
  constructor(name, width, height, seconds, hold, font) {
    Object.assign(this, { name, width, height, seconds, hold, font });
    this.rules = new Map();
    this.background = [];
    this.tubes = [];
    this.cores = [];
    this.foreground = [];
    this.characters = new Set('0123456789');
  }

  animation(kind, start, duration) {
    const key = `${kind}-${start}-${duration}`;
    if (this.rules.has(key)) return this.rules.get(key).name;
    const name = `motion${this.rules.size}`;
    const pct = (time) => Number((time * 100 / this.seconds).toFixed(3));
    const before = Math.max(0, pct(start) - 0.02);
    const begin = pct(start);
    const end = pct(start + duration);
    const off = Math.min(99.9, this.hold + pct(.5));
    const visible = kind === 'tube' ? 'opacity:1;stroke-dashoffset:1' : kind === 'type' ? 'opacity:1;clip-path:inset(0 100% 0 0)' : 'opacity:0';
    const full = kind === 'tube' ? 'opacity:1;stroke-dashoffset:0' : kind === 'type' ? 'opacity:1;clip-path:inset(0)' : 'opacity:1';
    const hidden = kind === 'tube' ? 'opacity:0;stroke-dashoffset:1' : kind === 'type' ? 'opacity:0;clip-path:inset(0 100% 0 0)' : 'opacity:0';
    const rewind = kind === 'tube' ? 'opacity:1;stroke-dashoffset:1' : hidden;
    const css = `.${name}{animation:${name} ${this.seconds}s ${kind === 'type' ? 'steps(15,end)' : 'linear'} infinite}
@keyframes ${name}{0%,${before}%{${hidden}}${begin}%{${visible}}${end}%,${this.hold}%{${full}}${off}%{${rewind}}100%{${hidden}}}`;
    this.rules.set(key, { name, css });
    return name;
  }

  tube(d, { xform = '', start = .1, duration = .8, width = 3, core = false, alpha = 1 } = {}) {
    const animation = this.animation('tube', start, duration);
    const props = `class="tube ${animation}" d="${xml(d)}" pathLength="1"`;
    const wrap = (color, weight) => `<g transform="${xml(xform || 'translate(0 0)')}" opacity="${alpha}"><path ${props} stroke="${color}" stroke-width="${weight}" vector-effect="non-scaling-stroke"/></g>`;
    this.tubes.push(wrap('var(--tube)', width));
    if (core) this.cores.push(wrap('var(--core)', Math.max(.7, width * .26)));
  }

  icon(name, x, y, size, start = .15, width = 2) {
    this.tube(icons[name]?.path || fallbackIcons[name] || fallbackIcons.generic, {
      xform: `translate(${x} ${y}) scale(${size / 24})`, start, duration: .65, width,
    });
  }

  text(value, x, y, { size = 23, tone = 'text', anchor = 'start', start = .25, duration = .5, type = false, heading = false, letter = 0 } = {}) {
    for (const char of String(value)) this.characters.add(char);
    const animation = this.animation(type ? 'type' : 'fade', start, duration);
    this.foreground.push(`<text x="${x}" y="${y}" font-family="${heading ? 'Archivo' : 'JetBrains Mono'}" font-size="${size}" fill="var(--${tone})" text-anchor="${anchor}" letter-spacing="${letter}" class="${animation}">${xml(value)}</text>`);
  }

  letters(value, x, y, { size, maxWidth, start = .35, cadence = .09, duration = .65, align = 'start', width = 3, fill = false } = {}) {
    const buffer = new hb.Buffer();
    buffer.addText(String(value).toUpperCase());
    buffer.guessSegmentProperties();
    hb.shape(this.font, buffer);
    const glyphs = buffer.getGlyphInfos();
    const positions = buffer.getGlyphPositions();
    const advance = positions.reduce((sum, glyph) => sum + glyph.xAdvance, 0);
    const scale = Math.min(size / 1000, advance && maxWidth ? maxWidth / advance : Infinity);
    let cursor = x - (align === 'middle' ? advance * scale / 2 : 0);
    for (const [i, glyph] of glyphs.entries()) {
      const d = this.font.glyphToPath(glyph.codepoint);
      const position = positions[i];
      if (d) {
        const xform = `translate(${(cursor + position.xOffset * scale).toFixed(2)} ${(y - position.yOffset * scale).toFixed(2)}) scale(${scale.toFixed(5)} ${(-scale).toFixed(5)})`;
        this.tube(d, { xform, start: start + i * cadence, duration, width, core: true });
        if (fill) {
          const animation = this.animation('fade', start + glyphs.length * cadence + duration, .42);
          this.background.push(`<g opacity=".13"><path class="${animation}" d="${d}" transform="${xform}" fill="var(--soft)"/></g>`);
        }
      }
      cursor += position.xAdvance * scale;
    }
  }

  heading(value, x = 55, y = 63) {
    this.text(value, x, y, { size: 37, heading: true, start: .1 });
    this.tube(`M${x} ${y + 19}h54`, { width: 3, core: true, start: .15 });
  }

  async prepare() {
    const alphabet = [...this.characters].join('');
    const [a, m] = await Promise.all([
      subsetFont(archivo, alphabet, { targetFormat: 'woff2', variationAxes: { wght: 700 } }),
      subsetFont(mono, alphabet, { targetFormat: 'woff2' }),
    ]);
    this.fontCss = `@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${a.toString('base64')}) format('woff2')}
@font-face{font-family:"JetBrains Mono";src:url(data:font/woff2;base64,${m.toString('base64')}) format('woff2')}`;
  }

  svg(theme) {
    const { width, height } = this;
    const tokens = Object.entries(colors[theme]).map(([key, value]) => `--${key}:${value}`).join(';');
    const glow = theme === 'dark'
      ? `<filter id="glow" filterUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}"><feGaussianBlur stdDeviation="4" result="halo"/><feMerge><feMergeNode in="halo"/><feMergeNode in="halo"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`
      : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title">
<title id="title">${xml(this.name)}</title>
<defs>${glow}</defs>
<style>
${this.fontCss}
svg{${tokens}}
.tube{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1 1;stroke-dashoffset:0}
.pulse{animation:pulse ${this.seconds}s linear infinite;opacity:0}
@keyframes pulse{0%,55%{opacity:0;transform:translateX(0)}60%{opacity:.72}76%{opacity:0;transform:translateX(774px)}100%{opacity:0}}
${[...this.rules.values()].map(rule => rule.css).join('\n')}
@media(prefers-reduced-motion:reduce){*{animation:none!important}.pulse{display:none}}
</style>
<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="25" fill="var(--bg)" stroke="var(--edge)" stroke-width="2"/>
${this.background.join('\n')}
<g${glow ? ' filter="url(#glow)"' : ''}>${this.tubes.join('\n')}</g>
${glow ? this.cores.join('\n') : ''}
${this.foreground.join('\n')}
</svg>\n`;
  }
}
