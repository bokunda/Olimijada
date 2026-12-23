# Pobeđuje ako može, blokira ako mora, inače igra što bliže sredini.
# Ulaz (jedan red po potezu): {"igra": "CETIRI_U_NIZU", "tabla": [42 polja], "ja": "O"}
# Polja idu s leva na desno, odozgo nadole. Izlaz: broj kolone 0-6.
import json
import sys


def ubaci(tabla, kolona, znak):
    """Vraća novu tablu, ili None ako je kolona puna."""
    for polje in range(35 + kolona, -1, -7):
        if tabla[polje] is None:
            return tabla[:polje] + [znak] + tabla[polje + 1:]
    return None


def pobedjuje(tabla, znak):
    for red in range(6):
        for kol in range(7):
            for dr, dk in ((0, 1), (1, 0), (1, 1), (1, -1)):
                if red + 3 * dr < 6 and 0 <= kol + 3 * dk < 7:
                    if all(tabla[(red + i * dr) * 7 + kol + i * dk] == znak for i in range(4)):
                        return True
    return False


def izaberi(tabla, ja):
    protivnik = "O" if ja == "X" else "X"
    slobodne = [k for k in (3, 2, 4, 1, 5, 0, 6) if tabla[k] is None]
    for znak in (ja, protivnik):
        for kolona in slobodne:
            if pobedjuje(ubaci(tabla, kolona, znak), znak):
                return kolona
    return slobodne[0]


for red in sys.stdin:
    stanje = json.loads(red)
    print(izaberi(stanje["tabla"], stanje["ja"]), flush=True)
