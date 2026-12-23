// Plays a random free cell.
// Input, one line per move: {"game": "TIC_TAC_TOE", "board": ["X", null, ...], "you": "O", "moves": [...]}
// Output: a cell from 0 to 8. Use console.error for your own messages.
const lines = require('readline').createInterface({ input: process.stdin });

lines.on('line', (line) => {
  const { board } = JSON.parse(line);
  const free = board.flatMap((mark, cell) => (mark === null ? [cell] : []));
  console.log(free[Math.floor(Math.random() * free.length)]);
});
