import Papa from 'papaparse';
async function run() {
  const url = 'https://docs.google.com/spreadsheets/d/18UWeERSijaz7kJX7zxcWh8QbC20cFR26B870MUrWPyY/export?format=csv&gid=1369802526';
  const res = await fetch(url);
  const text = await res.text();
  const parsed = Papa.parse(text, { header: false });
  console.log('Headers:', parsed.data[0]);
}
run();
