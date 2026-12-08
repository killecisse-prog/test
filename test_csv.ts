import Papa from 'papaparse';

async function run() {
  const url1 = 'https://docs.google.com/spreadsheets/d/1ENGV2ZM6Ln0ekcll54edlFjHessmpfLLTIq3PDnqB5w/export?format=csv&gid=0';
  const url2 = 'https://docs.google.com/spreadsheets/d/1ENGV2ZM6Ln0ekcll54edlFjHessmpfLLTIq3PDnqB5w/export?format=csv&gid=1719365755';
  
  const res1 = await fetch(url1);
  const text1 = await res1.text();
  const parsed1 = Papa.parse(text1, { header: true });
  console.log('Sheet 1 headers:', parsed1.meta.fields);
  console.log('Sheet 1 row 1:', parsed1.data[0]);

  const res2 = await fetch(url2);
  const text2 = await res2.text();
  const parsed2 = Papa.parse(text2, { header: true });
  console.log('Sheet 2 headers:', parsed2.meta.fields);
  console.log('Sheet 2 row 1:', parsed2.data[0]);
}
run();
