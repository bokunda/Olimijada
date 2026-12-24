// Plays a random legal move.
// Input, one line per move: {"game": "REVERSI", "board": [64 cells], "you": "O", "moves": [19, 26]}
// Cells go left to right, top to bottom. Output: one of the moves, a cell from 0 to 63.
const lines = require('readline').createInterface({ input: process.stdin });

lines.on('line', (line) => {
  const { moves } = JSON.parse(line);
  console.log(moves[Math.floor(Math.random() * moves.length)]);
});
