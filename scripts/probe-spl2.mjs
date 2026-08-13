// Slot 0 probe, take 2: preserveOrder so mixed content keeps document order.
import { readFileSync } from 'node:fs';
import { XMLParser } from 'fast-xml-parser';

const xml = readFileSync(process.argv[2], 'utf8');
const doc = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  textNodeName: '#text',
  preserveOrder: true,
  trimValues: false,
}).parse(xml);

// preserveOrder shape: every node is { <tag>: [children], ':@': {attrs} }
const tag = (n) => (n ? Object.keys(n).find((k) => k !== ':@') : undefined);
const kids = (n) => {
  const v = n ? n[tag(n)] : undefined;
  return Array.isArray(v) ? v : [];
};
const attrs = (n) => (n ? n[':@'] ?? {} : {});
const find = (nodes, name) => (nodes ?? []).filter((n) => tag(n) === name);
const first = (nodes, name) => find(nodes, name)[0];

// Walk mixed content in true document order.
function text(nodes) {
  let out = '';
  for (const n of nodes ?? []) {
    const t = tag(n);
    if (t === '#text') out += n['#text'];
    else if (t === 'br') out += ' ';
    else out += text(kids(n));
  }
  return out;
}
const clean = (s) => s.replace(/\s+/g, ' ').trim();

function units(textNode) {
  const out = [];
  for (const n of kids(textNode) ?? []) {
    const t = tag(n);
    if (t === 'paragraph') out.push(clean(text(kids(n))));
    else if (t === 'list') for (const it of find(kids(n), 'item')) out.push(clean(text(kids(it))));
    else if (t === 'table') out.push('[TABLE] ' + clean(text(kids(n))).slice(0, 100));
  }
  return out.filter((s) => s.length > 0);
}

const sections = [];
function walk(sec, path) {
  const c = attrs(first(kids(sec), 'code'));
  const title = clean(text(kids(first(kids(sec), 'title')) ?? []));
  const u = units(first(kids(sec), 'text'));
  // The label's own outline number ("5.1") is the stable public identity, when present.
  const label = (title.match(/^(\d+(?:\.\d+)*)\s/) ?? [])[1] ?? null;
  sections.push({ path, label, code: c['@code'], name: c['@displayName'], title, units: u });
  let i = 0;
  for (const comp of find(kids(sec), 'component'))
    for (const sub of find(kids(comp), 'section')) walk(sub, `${path}.${++i}`);
}

const root = kids(first(doc, 'document'));
console.log('setid  :', attrs(first(root, 'setId'))['@root']);
console.log('version:', attrs(first(root, 'versionNumber'))['@value']);

const body = kids(first(kids(first(root, 'component')), 'structuredBody'));
let i = 0;
for (const comp of find(body, 'component'))
  for (const sec of find(kids(comp), 'section')) walk(sec, String(++i));

const all = sections.flatMap((s) => s.units);
console.log('sections:', sections.length, '| units:', all.length);
console.log('unique walk paths:', new Set(sections.map((s) => s.path)).size, '/', sections.length);
const labelled = sections.filter((s) => s.label);
console.log('sections with outline number:', labelled.length, '| unique:', new Set(labelled.map((s) => s.label)).size);

console.log('\n--- the paragraph that was garbled before (4 CONTRAINDICATIONS) ---');
for (const u of sections.find((s) => s.label === '4').units) console.log('  *', u);

console.log('\n--- 5.x WARNINGS subsections ---');
for (const s of sections.filter((s) => s.label?.startsWith('5.'))) {
  console.log(`  ${s.label} ${s.title.slice(0, 60).padEnd(62)} units=${s.units.length}`);
}
console.log('\n  sample 5.2 p1:', sections.find((s) => s.label === '5.2')?.units[0]?.slice(0, 220));

console.log('\n--- 2.x DOSAGE subsections ---');
for (const s of sections.filter((s) => s.label?.startsWith('2.'))) {
  console.log(`  ${s.label} ${s.title.slice(0, 60).padEnd(62)} units=${s.units.length}`);
}

const short = all.filter((u) => u.length < 40).length;
console.log(`\nunits under 40 chars (likely fragments/noise): ${short} / ${all.length}`);
