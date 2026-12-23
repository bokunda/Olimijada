# Pobeđuje ako može, blokira ako mora, inače bira centar, pa ćoškove.
# Ulaz (jedan red po potezu): {"tabla": ["X", null, ...], "ja": "O"}
# Izlaz: broj polja 0-8. Za poruke koristi sys.stderr.
import json
import sys

LINIJE = [(0, 1, 2), (3, 4, 5), (6, 7, 8), (0, 3, 6), (1, 4, 7), (2, 5, 8), (0, 4, 8), (2, 4, 6)]


def zavrsava(tabla, znak):
    for linija in LINIJE:
        znaci = [tabla[p] for p in linija]
        if znaci.count(znak) == 2 and None in znaci:
            return linija[znaci.index(None)]
    return None


def izaberi(tabla, ja):
    protivnik = "O" if ja == "X" else "X"
    for znak in (ja, protivnik):
        polje = zavrsava(tabla, znak)
        if polje is not None:
            return polje
    return next(p for p in (4, 0, 2, 6, 8, 1, 3, 5, 7) if tabla[p] is None)


for red in sys.stdin:
    stanje = json.loads(red)
    print(izaberi(stanje["tabla"], stanje["ja"]), flush=True)
