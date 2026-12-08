import https from 'https';

https.get('https://docs.google.com/spreadsheets/d/1ENGV2ZM6Ln0ekcll54edlFjHessmpfLLTIq3PDnqB5w/export?format=csv', (res) => {
  if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
    https.get(res.headers.location, (res2) => {
      let data = '';
      res2.on('data', (chunk) => data += chunk);
      res2.on('end', () => console.log("Sheet 1:\n", data.substring(0, 1000)));
    });
  } else {
    let data = '';
    res.on('data', (chunk) => data += chunk);
    res.on('end', () => console.log("Sheet 1:\n", data.substring(0, 1000)));
  }
});

https.get('https://docs.google.com/spreadsheets/d/1ENGV2ZM6Ln0ekcll54edlFjHessmpfLLTIq3PDnqB5w/export?format=csv&gid=1719365755', (res) => {
  if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
    https.get(res.headers.location, (res2) => {
      let data = '';
      res2.on('data', (chunk) => data += chunk);
      res2.on('end', () => console.log("Sheet 2:\n", data.substring(0, 1000)));
    });
  } else {
    let data = '';
    res.on('data', (chunk) => data += chunk);
    res.on('end', () => console.log("Sheet 2:\n", data.substring(0, 1000)));
  }
});
