import https from 'https';

function fetchCsv(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return fetchCsv(res.headers.location).then(resolve).catch(reject);
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data.split('\n')[0]));
    }).on('error', reject);
  });
}

async function run() {
  const h1 = await fetchCsv('https://docs.google.com/spreadsheets/d/1ENGV2ZM6Ln0ekcll54edlFjHessmpfLLTIq3PDnqB5w/export?format=csv&gid=0');
  console.log('Sheet 1:', h1);
  const h2 = await fetchCsv('https://docs.google.com/spreadsheets/d/1ENGV2ZM6Ln0ekcll54edlFjHessmpfLLTIq3PDnqB5w/export?format=csv&gid=1719365755');
  console.log('Sheet 2:', h2);
}
run();
