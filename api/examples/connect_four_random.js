// Drops a disc into a random column that is not full.
// Input, one line per move: {"game": "CONNECT_FOUR", "board": [42 cells], "you": "O", "moves": [...]}
// Cells go left to right, top to bottom. Output: a column from 0 to 6.
const lines = require('readline').createInterface({ input: process.stdin });

lines.on('line', (line) => {
  const { board } = JSON.parse(line);
  const free = [0, 1, 2, 3, 4, 5, 6].filter((column) => board[column] === null);
  console.log(free[Math.floor(Math.random() * free.length)]);
});
