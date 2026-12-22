import { writeFile } from 'node:fs/promises';
import { colors, xml } from './svg.mjs';

export async function writeDocuments(config, cards) {
  const repository = (name) => `https://github.com/${encodeURIComponent(config.username)}/${encodeURIComponent(name)}`;
  const rows = [[{ id: 'header' }]];
  if (config.featuredProject) {
    rows.push([{ id: 'featured-project', href: repository(config.featuredProject.repo) }]);
  }
  rows.push(
    [{ id: 'about' }], [{ id: 'stack' }],
    [{ id: 'stats' }, { id: 'languages' }], [{ id: 'contributions' }], [{ id: 'projects' }],
  );
  for (let i = 0; i < config.projects.length; i += 2) {
    rows.push(config.projects.slice(i, i + 2).map(({ repo }, j) => ({ id: `project-${i + j + 1}`, href: repository(repo) })));
  }
  if (config.links.length) rows.push(config.links.map((link, i) => {
    const url = new URL(link.url);
    if (!['https:', 'mailto:'].includes(url.protocol)) throw new Error('Profile links must use HTTPS or mailto');
    return { id: `link-${i + 1}`, href: url.href };
  }));
  rows.push([{ id: 'footer' }]);

  function figure({ id, href }, width, theme) {
    const card = cards.get(id);
    const alt = xml(card.name);
    const src = (variant) => `profile/cards/${id}-${variant}.svg`;
    const dimensions = theme
      ? `width="${card.width}" height="${card.height}"`
      : `width="${width}%"`;
    const picture = `<img src="${src('dark')}" alt="${alt}" ${dimensions} />`;
    return href ? `<a href="${xml(href)}">${picture}</a>` : picture;
  }

  const readme = rows.map(row => {
    const width = row.length === 1 ? 100 : row.length === 2 ? 49 : row.length === 3 ? 32 : 23;
    return `<p align="center">\n  ${row.map(item => figure(item, width)).join('\n  ')}\n</p>`;
  }).join('\n\n');

  const view = (theme) => rows.map(row => `<div class="row columns-${row.length}">${row.map(item => figure(item, null, theme)).join('')}</div>`).join('\n');
  const preview = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${xml(config.name)} · GitHub profile preview</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:${colors.canvas};color:${colors.text};font:16px/1.4 system-ui,sans-serif}
a:focus-visible{outline:3px solid ${colors.tube};outline-offset:3px}
.example{padding:22px 16px 34px;min-height:100dvh}
.example.dark{background:${colors.canvas};color:${colors.text}}
.example h2{max-width:850px;margin:0 auto 12px;font-size:16px}
.preview{width:100%;max-width:850px;margin:auto;display:grid;gap:10px}
.row{display:grid;gap:10px;grid-template-columns:repeat(var(--count,1),minmax(0,1fr))}
.columns-2{--count:2}.columns-3{--count:3}.columns-4{--count:4}
.row img{width:100%;height:auto;display:block}
.row a{display:block;border-radius:13px}
.row a:hover{outline:1px solid ${colors.tube};outline-offset:1px}
@media(max-width:540px){.row.columns-2,.row.columns-3,.row.columns-4{grid-template-columns:1fr}}
</style>
</head>
<body>
<main>
<section class="example dark" aria-labelledby="dark-heading"><h2 id="dark-heading">GitHub profile preview</h2><div class="preview">${view('dark')}</div></section>
</main>
</body>
</html>\n`;
  await Promise.all([
    writeFile(new URL('../README.md', import.meta.url), readme + '\n'),
    writeFile(new URL('../preview.html', import.meta.url), preview),
  ]);
}
