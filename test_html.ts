async function run() {
  const url1 = 'https://docs.google.com/spreadsheets/d/1ENGV2ZM6Ln0ekcll54edlFjHessmpfLLTIq3PDnqB5w/edit?usp=sharing';
  const res1 = await fetch(url1);
  const text1 = await res1.text();
  const matches = text1.match(/gid=(\d+)/g);
  console.log('GIDs found:', [...new Set(matches)]);
}
run();
