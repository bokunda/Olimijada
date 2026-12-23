// Ubacuje žeton u nasumičnu kolonu koja nije puna.
// Ulaz (jedan red po potezu): {"igra": "CETIRI_U_NIZU", "tabla": [42 polja], "ja": "O"}
// Polja idu s leva na desno, odozgo nadole. Izlaz: broj kolone 0-6.
const redovi = require('readline').createInterface({ input: process.stdin });

redovi.on('line', (red) => {
  const { tabla } = JSON.parse(red);
  const slobodne = [0, 1, 2, 3, 4, 5, 6].filter((kolona) => tabla[kolona] === null);
  console.log(slobodne[Math.floor(Math.random() * slobodne.length)]);
});
