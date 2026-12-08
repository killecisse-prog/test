async function run() {
  const url1 = 'https://docs.google.com/spreadsheets/d/1ENGV2ZM6Ln0ekcll54edlFjHessmpfLLTIq3PDnqB5w/edit?usp=sharing';
  const res1 = await fetch(url1, { redirect: 'follow' });
  console.log('Final URL:', res1.url);
}
run();
