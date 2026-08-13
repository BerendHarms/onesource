// Ingest one approved source document.
//
//   node scripts/fetch-source.mjs <setid> [outfile]
//
// Routes through Bright Data's Web Unlocker when BRIGHTDATA_API_KEY is set, and
// falls back to a direct request when it is not. The fallback exists so the
// pipeline never blocks on a credential, but the route actually taken is
// printed and recorded, because "we used Bright Data" has to be checkable.
import { writeFileSync } from 'node:fs';

process.loadEnvFile('.env.local');

const SETID = process.argv[2] ?? 'e9481622-7cc6-418a-acb6-c5450daae9b0';
const OUT = process.argv[3] ?? 'source/eliquis.spl.xml';
const URL_ = `https://dailymed.nlm.nih.gov/dailymed/services/v2/spls/${SETID}.xml`;

const key = process.env.BRIGHTDATA_API_KEY;
const zone = process.env.BRIGHTDATA_ZONE ?? 'web_unlocker1';

async function viaBrightData() {
  const res = await fetch('https://api.brightdata.com/request', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ zone, url: URL_, format: 'raw' }),
  });
  if (!res.ok) throw new Error(`Bright Data ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.text();
}

async function direct() {
  const res = await fetch(URL_);
  if (!res.ok) throw new Error(`DailyMed ${res.status}`);
  return res.text();
}

let xml;
let route;
if (key) {
  try {
    xml = await viaBrightData();
    route = `Bright Data Web Unlocker (zone ${zone})`;
  } catch (err) {
    console.error(`Bright Data failed, falling back to direct: ${err.message}`);
    xml = await direct();
    route = 'direct (Bright Data attempted and failed)';
  }
} else {
  xml = await direct();
  route = 'direct (BRIGHTDATA_API_KEY not set)';
}

if (!xml.includes('<document') || !xml.includes('urn:hl7-org:v3')) {
  throw new Error('Response is not an SPL document. Refusing to overwrite the source.');
}

writeFileSync(OUT, xml);
console.log(`route  ${route}`);
console.log(`setid  ${SETID}`);
console.log(`wrote  ${OUT} (${xml.length.toLocaleString()} bytes)`);
