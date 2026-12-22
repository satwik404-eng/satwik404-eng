import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

const resolve = createRequire(import.meta.url).resolve;
const [archivo, mono] = await Promise.all([
  readFile(resolve('@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2')),
  readFile(resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2')),
]);
export const colors = {
  canvas: '#111515',
  bg: '#171B1B',
  panel: '#202626',
  edge: '#394443',
  tube: '#A7DBC2',
  soft: '#AFDEC9',
  text: '#F0F4F1',
  quiet: '#B1BEB8',
  faint: '#36413E',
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

export const rounded = (x, y, w, h, r) =>
  `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;

export class Card {
  constructor(name, width, height, cycleSeconds) {
    Object.assign(this, { name, width, height, cycleSeconds });
    this.rules = new Map();
    this.background = [];
    this.tubes = [];
    this.effects = [];
    this.foreground = [];
    this.characters = new Set('0123456789');
  }

  animation(kind, start, duration) {
    const key = `${kind}-${start}-${duration}`;
    if (this.rules.has(key)) return this.rules.get(key).name;
    const name = `motion${this.rules.size}`;
    const percent = seconds => (100 * seconds / this.cycleSeconds).toFixed(3);
    const end = start + duration;
    const fade = this.cycleSeconds - .58;
    const reset = this.cycleSeconds - .13;
    if (end >= fade) throw new RangeError('Card entrance exceeds its animation cycle');
    const line = kind === 'tube';
    const reveal = kind === 'reveal';
    const hidden = line ? 'opacity:0;stroke-dashoffset:1' : reveal ? 'opacity:0;clip-path:inset(0 100% 0 0)' : 'opacity:0;transform:translateY(10px)';
    const shown = line ? 'opacity:1;stroke-dashoffset:0' : reveal ? 'opacity:1;clip-path:inset(0)' : 'opacity:1;transform:translateY(0)';
    const fading = line ? 'opacity:0;stroke-dashoffset:0' : reveal ? 'opacity:0;clip-path:inset(0)' : 'opacity:0;transform:translateY(0)';
    const css = `.${name}{animation:${name} ${this.cycleSeconds}s cubic-bezier(.22,.72,.24,1) infinite}
@keyframes ${name}{0%,${percent(start)}%{${hidden}}${percent(end)}%,${percent(fade)}%{${shown}}${percent(reset)}%{${fading}}100%{${hidden}}}`;
    this.rules.set(key, { name, css });
    return name;
  }

  tube(d, { xform = '', start = .1, duration = .8, width = 3, alpha = 1, clipId } = {}) {
    const animation = this.animation('tube', start, duration);
    const clip = clipId ? ` clip-path="url(#${xml(clipId)})"` : '';
    const props = `class="tube ${animation}" d="${xml(d)}" pathLength="1"${clip}`;
    const wrap = (color, weight) => `<g transform="${xml(xform || 'translate(0 0)')}" opacity="${alpha}"><path ${props} stroke="${color}" stroke-width="${weight}" vector-effect="non-scaling-stroke"/></g>`;
    this.tubes.push(wrap('var(--tube)', width));
  }

  icon(name, x, y, size, start = .15, width = 2) {
    this.tube(icons[name]?.path || fallbackIcons[name] || fallbackIcons.generic, {
      xform: `translate(${x} ${y}) scale(${size / 24})`, start, duration: .65, width,
    });
  }

  text(value, x, y, { size = 23, tone = 'text', anchor = 'start', start = .25, duration = .5, heading = false, reveal = false, letter = 0 } = {}) {
    for (const char of String(value)) this.characters.add(char);
    const animation = this.animation(reveal ? 'reveal' : 'fade', start, duration);
    this.foreground.push(`<text x="${x}" y="${y}" font-family="${heading ? 'Archivo' : 'JetBrains Mono'}" font-size="${size}" fill="var(--${tone})" text-anchor="${anchor}" letter-spacing="${letter}" class="${animation}">${xml(value)}</text>`);
  }

  heading(value, x = 55, y = 63) {
    this.text(value, x, y, { size: 37, heading: true, reveal: true, start: .12, duration: .72 });
    this.tube(`M${x} ${y + 17}h64`, { start: .28, duration: 1.05, width: 2.65 });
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

  svg() {
    const { width, height } = this;
    const tokens = Object.entries(colors).map(([key, value]) => `--${key}:${value}`).join(';');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title">
<title id="title">${xml(this.name)}</title>
<style>
${this.fontCss}
svg{${tokens}}
.tube{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1 1;stroke-dashoffset:0}
.pulse{animation:pulse 11s linear infinite;opacity:0}
@keyframes pulse{0%,54%{opacity:0;transform:translateX(0)}60%{opacity:.42}76%{opacity:0;transform:translateX(774px)}100%{opacity:0}}
${this.effects.join('\n')}
${[...this.rules.values()].map(rule => rule.css).join('\n')}
@media(prefers-reduced-motion:reduce){*{animation:none!important}.pulse,.motion-only{display:none}}
</style>
<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="18" fill="var(--bg)" stroke="var(--edge)" stroke-width="1.5"/>
${this.background.join('\n')}
<g>${this.tubes.join('\n')}</g>
${this.foreground.join('\n')}
</svg>\n`;
  }
}
