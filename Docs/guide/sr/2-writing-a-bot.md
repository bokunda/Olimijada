# Kako se piše bot

Bot je običan program u JavaScript-u ili Python-u. Za svaki svoj potez dobija **jedan red JSON-a** na standardni ulaz i ispisuje **jedan broj** na standardni izlaz.

```json
{"game": "TIC_TAC_TOE", "board": ["X", null, "O", null, null, null, null, null, null], "you": "X", "moves": [1, 3, 4, 5, 6, 7, 8]}
```

| Polje | Značenje |
|---|---|
| `game` | igra |
| `board` | polja s leva na desno, odozgo nadole: `"X"`, `"O"` ili `null` za prazno |
| `you` | tvoj znak u ovom meču |
| `moves` | svi dozvoljeni potezi; odgovor mora biti jedan od njih |

X uvek igra prvi. Bot u jednom meču može biti X, a u sledećem O, pa uvek gledaj `you`.

## Igre

| Igra | `board` | Potez | Pobeda |
|---|---|---|---|
| Iks-oks | 9 polja, 3x3 | polje od 0 do 8 | tri u nizu |
| Četiri u nizu | 42 polja, 6 redova po 7 | kolona od 0 do 6 | četiri u nizu |
| Reversi | 64 polja, 8x8 | polje od 0 do 63 | više žetona na kraju |

Broj polja se računa kao `red * broj_kolona + kolona`, a redovi i kolone počinju od 0.

U Reversiju se igrač koji nema potez preskače. Tada protivnik igra dva puta zaredom, a tvoj bot jednostavno ne dobije red.

## Najjednostavniji bot

Igra prvi dozvoljen potez, u svakoj igri.

Python:

```python
import json, sys

for line in sys.stdin:
    print(json.loads(line)["moves"][0], flush=True)
```

JavaScript:

```js
const lines = require('readline').createInterface({ input: process.stdin });

lines.on('line', (line) => {
  console.log(JSON.parse(line).moves[0]);
});
```

U Python-u ne zaboravi `flush=True`. Program treba da radi do kraja meča i čeka sledeći red, a ne da se ugasi posle prvog poteza.

## Poruke za tebe

Na standardni izlaz ide samo potez. Sve što želiš da ispišeš za sebe šalji na stderr:

```python
print("razmatram", move, file=sys.stderr)
```

```js
console.error('razmatram', move);
```

Te poruke vidiš uz meč. Vlasnik drugog bota ih ne vidi. Čuva se prvih 4000 znakova.

## Ograničenja

| Šta | Koliko |
|---|---|
| prvi potez | 8 sekundi, zajedno sa pokretanjem |
| svaki sledeći potez | 1 sekunda |
| memorija | 96 MB |
| procesor | pola jezgra |
| veličina koda | 50.000 znakova, jedan fajl |
| internet i pisanje na disk | nije dozvoljeno |
| dodatni paketi | nema ih, samo ono što dolazi uz Node.js 24 i Python 3.13 |

Bot gubi meč ako zakasni, ugasi se, ispiše nešto što nije broj ili odigra potez koji nije u `moves`.

## Editor

![Editor](../images/editor.jpg)

- **Jezik** učitava primer za taj jezik. Ako si kod već menjao, ostaje tvoj kod.
- **Probaj** pušta kod protiv izabranog bota. Tvoj kod igra kao X. Meč se ne beleži i ne menja rejting.
- Izmene se čuvaju u pregledaču dok ih ne sačuvaš na sajtu ili ne klikneš na **Odbaci izmene**. Na drugom računaru ih nema.
- Tab uvlači red. Za izlazak iz editora tastaturom pritisni Esc, pa Tab.

## Nova verzija

Na strani bota klikni na **Izmeni kod** ili **Dodaj novu verziju**. Rejting i odigrani mečevi ostaju, a nova verzija igra od sledećeg meča. Stare verzije se čuvaju i njihov kod vidiš samo ti.

Možeš imati najviše 20 botova i 100 verzija po botu.

## Ideje za bolji bot

1. Ako možeš da pobediš ovim potezom, pobedi.
2. Ako bi protivnik pobedio sledećim, blokiraj ga.
3. Gledaj više poteza unapred (algoritam minimax sa alfa-beta odsecanjem).
4. U četiri u nizu vredi sredina, a u Reversiju uglovi. Polja pored praznog ugla su opasna.
5. Meri vreme i stani pre isteka jedne sekunde.

Prva dva koraka već imaš u Python primerima za iks-oks i četiri u nizu.
