import Papa from 'papaparse';
async function run() {
  const urls = [
    "https://docs.google.com/spreadsheets/d/18UWeERSijaz7kJX7zxcWh8QbC20cFR26B870MUrWPyY/export?format=csv&gid=1369802526",
    "https://docs.google.com/spreadsheets/d/18UWeERSijaz7kJX7zxcWh8QbC20cFR26B870MUrWPyY/export?format=csv&gid=741153781",
    "https://docs.google.com/spreadsheets/d/1otOzIAgGdqXNMzgN8EPs-79UbLj9jWYprRjSf-9k7Ic/export?format=csv&gid=0",
    "https://docs.google.com/spreadsheets/d/1otOzIAgGdqXNMzgN8EPs-79UbLj9jWYprRjSf-9k7Ic/export?format=csv&gid=412260632",
    "https://docs.google.com/spreadsheets/d/14ZvhkbDx2MAeDvnISlCQJd7MKsWOaGM9A70kiboacDg/export?format=csv&gid=0",
    "https://docs.google.com/spreadsheets/d/14ZvhkbDx2MAeDvnISlCQJd7MKsWOaGM9A70kiboacDg/export?format=csv&gid=517375432"
  ];
  for (const url of urls) {
    const res = await fetch(url);
    const text = await res.text();
    const parsed = Papa.parse(text, { header: false });
    console.log(url);
    console.log('Headers:', parsed.data[0]);
  }
}
run();
