// Igra nasumično slobodno polje.
// Ulaz (jedan red po potezu): {"tabla": ["X", null, ...], "ja": "O"}
// Izlaz: broj polja 0-8. Za poruke koristi console.error.
const redovi = require('readline').createInterface({ input: process.stdin });

redovi.on('line', (red) => {
  const { tabla } = JSON.parse(red);
  const slobodna = tabla.flatMap((znak, polje) => (znak === null ? [polje] : []));
  console.log(slobodna[Math.floor(Math.random() * slobodna.length)]);
});
