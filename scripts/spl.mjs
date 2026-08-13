// SPL (HL7 v3) reader for OneSource.
//
// Two rules learned from probing the Eliquis label, both load-bearing:
//   1. preserveOrder is mandatory. Without it, fast-xml-parser groups same-named
//      children into arrays and destroys document order in mixed content, which
//      silently scrambles sentences like "Active pathological bleeding [see ...]".
//   2. The section number lives in the title text ("5.1 Bleeding"), not in the
//      tree. Numbered sections frequently hold no text of their own; the prose
//      sits in unnumbered SPL UNCLASSIFIED SECTION children, so a child inherits
//      the nearest numbered ancestor.
import { readFileSync } from 'node:fs';
import { XMLParser } from 'fast-xml-parser';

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
// List items carry a <caption> bullet that is presentation, not content.
const stripBullet = (s) => s.replace(/^[••●\-–]\s*/, '').trim();

// One text-bearing unit of a section, in document order.
function* unitsOf(textNode) {
  let table = 0;
  for (const node of kids(textNode)) {
    const t = tag(node);
    if (t === 'paragraph') {
      yield { kind: 'paragraph', text: clean(text(kids(node))) };
    } else if (t === 'list') {
      for (const item of find(kids(node), 'item')) {
        yield { kind: 'listItem', text: stripBullet(clean(text(kids(item)))) };
      }
    } else if (t === 'table') {
      table += 1;
      for (const part of kids(node)) {
        if (!['thead', 'tbody', 'tfoot'].includes(tag(part))) continue;
        for (const row of find(kids(part), 'tr')) {
          const cells = kids(row)
            .filter((c) => ['td', 'th'].includes(tag(c)))
            .map((c) => clean(text(kids(c))))
            .filter((c) => c.length > 0);
          if (cells.length) yield { kind: 'tableRow', table, text: cells.join(' | ') };
        }
      }
    }
  }
}

/**
 * Read an SPL file into a flat, ordered list of text units.
 * Each unit carries the outline number of its nearest numbered ancestor.
 */
export function readSpl(path) {
  const raw = readFileSync(path, 'utf8');
  const doc = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    textNodeName: '#text',
    preserveOrder: true,
    trimValues: false,
  }).parse(raw);

  const root = kids(first(doc, 'document'));
  const meta = {
    setid: attrs(first(root, 'setId'))['@root'],
    version: attrs(first(root, 'versionNumber'))['@value'],
    effectiveTime: attrs(first(root, 'effectiveTime'))['@value'],
    title: clean(text(kids(first(root, 'title')))),
  };

  const units = [];
  const sections = [];

  function walk(sec, inherited, inheritedTitle) {
    const title = clean(text(kids(first(kids(sec), 'title'))));
    const code = attrs(first(kids(sec), 'code'))['@code'];
    // The boxed warning carries no outline number but is the strongest safety
    // content in the label, so give it a reserved one.
    const own = code === '34066-1' ? 'BW' : (title.match(/^(\d+(?:\.\d+)*)\s/) ?? [])[1];
    const section = own ?? inherited;
    const sectionTitle = own ? title : inheritedTitle;

    if (section) sections.push({ section, title: sectionTitle, code });
    for (const u of unitsOf(first(kids(sec), 'text'))) {
      units.push({ ...u, section, sectionTitle, code });
    }
    for (const comp of find(kids(sec), 'component')) {
      for (const sub of find(kids(comp), 'section')) walk(sub, section, sectionTitle);
    }
  }

  const body = kids(first(kids(first(root, 'component')), 'structuredBody'));
  for (const comp of find(body, 'component')) {
    for (const sec of find(kids(comp), 'section')) walk(sec, null, null);
  }

  return { meta, units, sections, rawLength: raw.length };
}

export { clean };
