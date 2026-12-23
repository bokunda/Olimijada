# Wins if it can, blocks if it must, otherwise takes the centre, then the corners.
# Input, one line per move: {"game": "TIC_TAC_TOE", "board": ["X", null, ...], "you": "O", "moves": [...]}
# Output: a cell from 0 to 8. Use sys.stderr for your own messages.
import json
import sys

LINES = [(0, 1, 2), (3, 4, 5), (6, 7, 8), (0, 3, 6), (1, 4, 7), (2, 5, 8), (0, 4, 8), (2, 4, 6)]


def completing_cell(board, mark):
    for line in LINES:
        marks = [board[cell] for cell in line]
        if marks.count(mark) == 2 and None in marks:
            return line[marks.index(None)]
    return None


def choose(board, you):
    opponent = "O" if you == "X" else "X"
    for mark in (you, opponent):
        cell = completing_cell(board, mark)
        if cell is not None:
            return cell
    return next(cell for cell in (4, 0, 2, 6, 8, 1, 3, 5, 7) if board[cell] is None)


for line in sys.stdin:
    state = json.loads(line)
    print(choose(state["board"], state["you"]), flush=True)
