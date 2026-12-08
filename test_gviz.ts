import Papa from 'papaparse';
async function run() {
  const url1 = 'https://docs.google.com/spreadsheets/d/1ENGV2ZM6Ln0ekcll54edlFjHessmpfLLTIq3PDnqB5w/gviz/tq?tqx=out:csv';
  const res1 = await fetch(url1);
  const text1 = await res1.text();
  const parsed1 = Papa.parse(text1, { header: true });
  console.log('Sheet 1 headers:', parsed1.meta.fields);
  console.log('Sheet 1 row 1:', parsed1.data[0]);
}
run();
