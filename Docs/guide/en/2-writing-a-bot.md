# Writing a bot

A bot is an ordinary JavaScript or Python program. For each of its moves it receives **one line of JSON** on standard input and prints **one number** to standard output.

```json
{"game": "TIC_TAC_TOE", "board": ["X", null, "O", null, null, null, null, null, null], "you": "X", "moves": [1, 3, 4, 5, 6, 7, 8]}
```

| Field | Meaning |
|---|---|
| `game` | the game |
| `board` | cells from left to right, top to bottom: `"X"`, `"O"` or `null` for an empty one |
| `you` | your mark in this match |
| `moves` | every legal move; the answer must be one of them |

X always plays first. A bot can be X in one match and O in the next, so always look at `you`.

## Games

| Game | `board` | Move | Win |
|---|---|---|---|
| Tic-tac-toe | 9 cells, 3 by 3 | cell from 0 to 8 | three in a line |
| Connect four | 42 cells, 6 rows of 7 | column from 0 to 6 | four in a line |
| Reversi | 64 cells, 8 by 8 | cell from 0 to 63 | more discs at the end |

A cell's number is `row * number_of_columns + column`, with rows and columns counted from 0.

In Reversi a player who cannot move is skipped. The opponent then moves twice in a row, and your bot simply receives no line.

## The simplest bot

It plays the first legal move, in every game.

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

In Python, do not forget `flush=True`. The program has to keep running until the end of the match and wait for the next line, not exit after the first move.

## Messages for yourself

Only the move goes to standard output. Print anything meant for you to stderr:

```python
print("considering", move, file=sys.stderr)
```

```js
console.error('considering', move);
```

You see these messages next to the match. The other bot's owner does not. The first 4000 characters are kept.

## Limits

| What | How much |
|---|---|
| first move | 8 seconds, including startup |
| every other move | 1 second |
| memory | 96 MB |
| processor | half a core |
| code size | 50,000 characters, one file |
| internet and writing to disk | not allowed |
| extra packages | none, only what comes with Node.js 24 and Python 3.13 |

A bot loses the match if it is late, crashes, prints something that is not a number, or plays a move that is not in `moves`.

## The editor

![The editor](../images/editor.jpg)

- **Language** loads the example for that language. If you have already changed the code, your code stays.
- **Try it** runs the code against the chosen bot. Your code plays X. The match is not recorded and does not change the ratings.
- Changes are kept in your browser until you save them on the site or click **Discard changes**. They are not available on another computer.
- Tab indents. To leave the editor with the keyboard, press Esc and then Tab.

## A new version

On the bot's page click **Edit code** or **Upload a new version**. The rating and the matches stay, and the new version plays from the next match on. Old versions are kept, and only you can see their code.

You can have at most 20 bots, and 100 versions of each.

## Ideas for a better bot

1. If you can win with this move, win.
2. If the opponent would win with the next one, block it.
3. Look several moves ahead (minimax with alpha-beta pruning).
4. The middle is valuable in connect four, and the corners in Reversi. Cells next to an empty corner are dangerous.
5. Measure the time and stop before one second is up.

The Python examples for tic-tac-toe and connect four already do the first two.
