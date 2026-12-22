import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Card, outlineFont, rounded } from './svg.mjs';
import { tracePortrait } from './trace.mjs';
import { writeDocuments } from './documents.mjs';

const file = path => new URL(path, import.meta.url);
const readJson = async path => JSON.parse(await readFile(file(path), 'utf8'));
const config = await readJson('./config.json');
const data = await readJson('./data/github.json').catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return readJson('./github-public.json');
});
const portrait = config.portraitPaths
  ? await readJson(config.portraitPaths)
  : await tracePortrait(fileURLToPath(file(config.portrait)));
const font = await outlineFont(`${config.name.toUpperCase()}${config.footer.toUpperCase()}0123456789—,`);
const full = 1280, half = 630;
const cards = new Map();
const add = (id, name, width, height, seconds, hold) => {
  const card = new Card(name, width, height, seconds, hold, font);
  cards.set(id, card);
  return card;
};
const number = (value) => Number.isFinite(value) ? new Intl.NumberFormat('en-US').format(value) : '—';
const dates = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dateLabel = (day) => dates.format(new Date(day + 'T00:00:00Z'));
const duration = (days) => `${days} ${days === 1 ? 'day' : 'days'}`;
const sizes = data.languages;
const totalBytes = Object.values(sizes).reduce((total, size) => total + size, 0);
const languages = Object.entries(sizes).slice(0, 5).map(([name, size]) => [name, size / totalBytes]);
if (Object.keys(sizes).length > 5) languages.push(['Other', 1 - languages.reduce((sum, [, share]) => sum + share, 0)]);

const header = add('header', `${config.name}, ${config.role} at ${config.location}, @${config.username}`, full, 440, 7.2, 91.7);
header.background.push('<path d="M455 66V374" stroke="var(--faint)" stroke-width="2"/>');
for (const [i, d] of portrait.entries()) {
  header.tube(d, { xform: 'translate(25 30) scale(.94 1)', start: .15 + i * 3.15 / portrait.length, duration: .88, width: i === 0 || i >= portrait.length - 4 ? 3.1 : 2.2, core: i === 0 || i === 3 });
}
header.letters(config.name, 510, 222, { size: 164, maxWidth: 704, start: .95, cadence: .16, duration: 1.05, width: 3.5, fill: true });
header.text(config.role, 516, 282, { size: 38, start: 2.7, duration: 1.05, type: true });
header.tube('M518 313H1212', { start: 3.24, duration: .78, width: 1.5, alpha: .58 });
header.icon('pin', 514, 337, 25, 3.42);
header.text(config.location, 554, 359, { size: 25, tone: 'quiet', start: 3.76 });
header.text(`@${config.username}`, 1209, 359, { size: 25, tone: 'quiet', start: 3.95, anchor: 'end' });

const about = add('about', `About. ${config.about.map(item => item.text).join(' ')}`, full, 139 + 59 * config.about.length, 6.7, 91.8);
about.heading('About');
about.tube(`M67 117V${120 + 59 * (config.about.length - 1)}`, { start: .35, duration: 1.3, core: true });
for (const [i, item] of config.about.entries()) {
  const y = 127 + i * 59;
  const t = .65 + i * .49;
  about.tube(`M59 ${y}a8 8 0 1 0 16 0a8 8 0 1 0 -16 0`, { start: t, duration: .35, core: i === 0 });
  if (!i) about.foreground.push(`<circle cx="67" cy="${y}" r="4" fill="var(--soft)" class="${about.animation('fade', t + .2, .3)}"/>`);
  about.text(item.label, 101, y + 8, { size: 20, tone: 'soft', start: t + .25, type: true, letter: 1.3 });
  about.text(item.text, 270, y + 8, { size: 25, start: t + .42, duration: .75, type: true });
}

const stack = add('stack', `Stack. ${config.stack.map(item => item.name).join(', ')}.`, full, 143 + Math.ceil(config.stack.length / 8) * 125, 13, 86);
stack.heading('Stack');
for (const [i, tool] of config.stack.entries()) {
  const x = 54 + (i % 8) * 147;
  const y = 109 + Math.floor(i / 8) * 125;
  const t = .4 + i * .27;
  stack.tube(rounded(x, y, 135, 112, 15), { start: t, duration: .75, width: 1.65, alpha: .73 });
  stack.icon(tool.icon, x + 49, y + 18, 36, t + .33, 1.55);
  stack.text(tool.name, x + 67.5, y + 87, { size: 18, start: t + .78, anchor: 'middle' });
}

const statsItems = [
  ['Commits', data.stats.commits], ['Pull requests', data.stats.prs], ['Issues', data.stats.issues],
  ['Stars earned', data.stats.stars], ['Repositories', data.stats.repos],
];
const stats = add('stats', `Public stats. ${statsItems.map(([label, value]) => `${label}: ${value ?? 'unavailable'}`).join(', ')}.`, half, 412, 11, 84);
stats.heading('Public stats', 40);
stats.text('PAST YEAR · TOTAL STARS & REPOS', 40, 117, { size: 17, tone: 'quiet', start: .36, letter: .35 });
for (const [i, [label, value]] of statsItems.entries()) {
  const y = 161 + i * 51;
  stats.text(label, 40, y, { size: 23, start: .62 + i * .46 });
  stats.background.push(`<path d="M40 ${y + 15}H590" stroke="var(--faint)"/>`);
  stats.letters(number(value), 535, y + 1, { size: 36, maxWidth: 103, start: .77 + i * .46, align: 'middle', width: 1.8 });
}
if (data.stats.commits == null) stats.text('Commits pending authenticated refresh.', 40, 387, { size: 17, tone: 'quiet', start: 2.7 });

const langSummary = languages.map(([name, share]) => `${name} ${(100 * share).toFixed(1)}%`).join(', ');
const lang = add('languages', `Languages by bytes in public repositories. ${langSummary}`, half, 412, 12, 85);
lang.heading('Languages', 40);
lang.text('PUBLIC REPOSITORIES BY CODE SIZE', 40, 117, { size: 17, tone: 'quiet', start: .36, letter: .35 });
for (const [i, [name, share]] of languages.entries()) {
  const y = 160 + i * 41;
  lang.text(name, 40, y, { size: 20, start: .55 + i * .34 });
  lang.background.push(`<path d="M184 ${y - 5}h295" stroke="var(--faint)" stroke-width="6" stroke-linecap="round"/>`);
  if (share > 0) lang.tube(`M184 ${y - 5}h${(295 * share).toFixed(1)}`, { start: .67 + i * .34, duration: 1.2, width: 5.5, core: true });
  lang.text(`${(100 * share).toFixed(1)}%`, 589, y, { size: 20, tone: 'quiet', start: 1.1 + i * .34, anchor: 'end' });
}
if (!languages.length) lang.text('No public language data.', 40, 166, { size: 21, tone: 'quiet', start: .8 });

const calendar = data.calendar;
const latest = calendar.at(-1)?.date;
const dayNumber = (date) => Date.parse(date + 'T00:00:00Z') / 86400000;
const startOfGraph = dayNumber(calendar[0].date) - new Date(calendar[0].date + 'T00:00:00Z').getUTCDay();
const total = calendar.reduce((sum, day) => sum + day.count, 0);
let longest = [], streak = [], ending = [];
for (const day of calendar) {
  if (!day.count) { streak = []; continue; }
  if (streak.length && dayNumber(day.date) - dayNumber(streak.at(-1).date) !== 1) streak = [];
  streak.push(day);
  if (streak.length > longest.length) longest = [...streak];
  ending = [...streak];
}
const current = ending.length && dayNumber(latest) - dayNumber(ending.at(-1).date) <= 1 ? ending : [];
const range = (days) => days.length ? `${dateLabel(days[0].date)} – ${dateLabel(days.at(-1).date)}` : '—';
const contrib = add('contributions', `Contributions. ${total} total. Current streak ${duration(current.length)}. Longest streak ${duration(longest.length)}.`, full, 342, 13, 78);
contrib.heading('Contributions');
contrib.text(`${dateLabel(calendar[0].date)}, ${calendar[0].date.slice(0, 4)} – ${dateLabel(latest)}, ${latest.slice(0, 4)}`, 816, 63, { anchor: 'end', size: 20, tone: 'quiet' });
const xFor = (day) => 55 + Math.floor((dayNumber(day.date) - startOfGraph) / 7) * 14.35;
const weeks = Map.groupBy(calendar, day => Math.floor((dayNumber(day.date) - startOfGraph) / 7));
const opacities = [.025, .26, .45, .67, .94];
const pulse = [];
let lastMonthWeek = -10;
for (const [week, days] of weeks) {
  const month = days.find(day => day.date.endsWith('-01'));
  if (month && week - lastMonthWeek >= 3) {
    const label = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(new Date(month.date + 'T00:00:00Z'));
    contrib.text(label, xFor(month), 119, { size: 16, tone: 'quiet', start: .4 + week * .064 });
    lastMonthWeek = week;
  }
  const tiles = days.map(day => {
    const x = xFor(day).toFixed(2);
    const y = 135 + ((dayNumber(day.date) - startOfGraph) % 7) * 19;
    if (day.count) pulse.push(`<rect x="${x}" y="${y}" width="11" height="14" rx="2"/>`);
    return `<rect x="${x}" y="${y}" width="11" height="14" rx="2" fill="var(--tube)" fill-opacity="${opacities[day.level]}" stroke="${day.level ? 'var(--tube)' : 'var(--faint)'}" stroke-width="1.15"/>`;
  });
  contrib.foreground.push(`<g class="${contrib.animation('fade', .36 + week * .064, .55)}">${tiles.join('')}</g>`);
}
if (pulse.length) {
  contrib.foreground.push(`<defs><linearGradient id="pulse"><stop stop-color="white" stop-opacity="0"/><stop offset=".5" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><mask id="pulse-cells" maskUnits="userSpaceOnUse" x="45" y="126" width="780" height="144"><g fill="white">${pulse.join('')}</g></mask></defs><g mask="url(#pulse-cells)"><rect class="pulse" x="0" y="130" width="83" height="140" fill="url(#pulse)"/></g>`);
}
if (longest.length) {
  contrib.tube(`M${xFor(longest[0])} 278H${xFor(longest.at(-1)) + 11}`, { start: 3.69, duration: .65, width: 3, core: true });
  contrib.text(`Longest streak · ${range(longest)}`, 55, 308, { size: 17, tone: 'quiet', start: 3.9 });
}
contrib.background.push('<path d="M846 104V302" stroke="var(--faint)" stroke-width="2"/>');
for (const [i, [label, value]] of [
  ['Total contributions', total], ['Current streak', current.length], ['Longest streak', longest.length],
].entries()) {
  const y = 159 + i * 61;
  contrib.text(label, 876, y, { size: 21, start: 2.3 + i * .53 });
  contrib.letters(number(value), 1183, y + 2, { size: 42, maxWidth: 75, start: 2.55 + i * .53, width: 2, align: 'middle' });
  if (i > 0) contrib.text('d', 1223, y, { size: 17, tone: 'quiet', start: 3 + i * .45 });
}
if (current.length) contrib.text(range(current), 876, 242, { size: 15, tone: 'quiet', start: 3.05 });

add('projects', 'Projects', full, 108, 10, 90).heading('Projects');
if (config.featuredProject) {
  const { name, title, description, hardware } = config.featuredProject;
  const card = add('featured-project', `${name}. ${title}. ${description} ${hardware}.`, full, 238, 10, 90);
  card.tube(rounded(17, 17, 1246, 204, 17), { start: .2, duration: 1.25, width: 2.15, alpha: .83 });
  card.icon('repository', 49, 62, 39, .48, 2.15);
  card.text(name, 110, 100, { size: 51, heading: true, start: .62 });
  card.text(title, 52, 153, { size: 29, tone: 'soft', heading: true, start: .97 });
  card.text(description, 52, 194, { size: 23, start: 1.17, type: true, duration: .9 });
  card.text(hardware, 1194, 98, { size: 22, anchor: 'end', tone: 'quiet', start: 1.05 });
  card.tube('M1120 143h71m-14 -13l14 13 -14 13', { start: 1.14, duration: .58, width: 2.2, core: true });
}

for (const [i, project] of config.projects.entries()) {
  const card = add(`project-${i + 1}`, `${project.name}. ${project.description.join(' ')} ${project.tag}.`, half, 214, 10, 90);
  const t = .2 + i * .19;
  card.tube(rounded(17, 17, 596, 180, 17), { start: t, duration: 1.24, width: 1.6, alpha: .62 });
  card.icon('repository', 40, 35, 33, t + .25, 2);
  card.text(project.name, 93, 62, { size: 32, heading: true, start: t + .55 });
  for (const [j, line] of project.description.entries()) {
    card.text(line, 43, 112 + j * 29, { size: 22, start: t + .8 + j * .2 });
  }
  card.text(project.tag, 43, 176, { size: 17, tone: 'soft', letter: .7, start: t + 1.2 });
  card.tube('M552 54h24m-10 -10l10 10 -10 10', { start: t + .75, duration: .55, width: 1.7 });
}

const linkWidth = config.links.length > 2 ? 303 : half;
for (const [i, link] of config.links.entries()) {
  const card = add(`link-${i + 1}`, link.name, linkWidth, 99, 10, 90);
  card.tube(rounded(11, 11, linkWidth - 22, 77, 17), { start: .21 + i * .23, duration: 1.05, width: 1.5, alpha: .67 });
  card.icon(link.icon, linkWidth / 2 - 87, 35, 29, .55 + i * .23, 1.55);
  card.text(link.name, linkWidth / 2 - 43, 59, { size: 25, heading: true, start: .95 + i * .23 });
}

const footer = add('footer', `${config.footer}. Updated ${data.updated}.`, full, 172, 10, 88);
footer.letters(config.footer, 640, 85, { size: 62, maxWidth: 1070, align: 'middle', start: .26, cadence: .085, width: 2.4, fill: true });
const printedDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(data.updated + 'T00:00:00Z'));
footer.text(`Lit up ${printedDate} · Daily refresh`, 640, 132, { size: 22, tone: 'quiet', anchor: 'middle', start: 2.7 });

await mkdir(file('./cards/'), { recursive: true });
await Promise.all([...cards].map(async ([id, card]) => {
  await card.prepare();
  await writeFile(file(`./cards/${id}-dark.svg`), card.svg('dark'));
}));
await writeDocuments(config, cards);
console.log(`Rendered ${cards.size} SVGs, README.md and preview.html.`);
