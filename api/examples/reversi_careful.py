# Takes corners, avoids the cells next to them, and otherwise leaves the opponent as few moves as possible.
# Input, one line per move: {"game": "REVERSI", "board": [64 cells], "you": "O", "moves": [19, 26]}
# Cells go left to right, top to bottom. Output: one of the moves, a cell from 0 to 63.
import json
import sys

DIRECTIONS = [(r, c) for r in (-1, 0, 1) for c in (-1, 0, 1) if (r, c) != (0, 0)]
CORNERS = {0, 7, 56, 63}
NEXT_TO_CORNERS = {1, 8, 9, 6, 14, 15, 48, 49, 57, 54, 55, 62}


def flipped(board, mark, cell):
    """Returns the opponent's discs that the move turns."""
    result = []
    for dr, dc in DIRECTIONS:
        row, col, line = cell // 8 + dr, cell % 8 + dc, []
        while 0 <= row < 8 and 0 <= col < 8 and board[row * 8 + col] not in (None, mark):
            line.append(row * 8 + col)
            row, col = row + dr, col + dc
        if 0 <= row < 8 and 0 <= col < 8 and board[row * 8 + col] == mark:
            result += line
    return result


def score(board, you, move):
    opponent = "O" if you == "X" else "X"
    after = list(board)
    for cell in [move] + flipped(board, you, move):
        after[cell] = you
    replies = sum(1 for cell in range(64) if after[cell] is None and flipped(after, opponent, cell))
    return (move in CORNERS) * 100 - (move in NEXT_TO_CORNERS) * 20 - replies


for line in sys.stdin:
    state = json.loads(line)
    board, you = state["board"], state["you"]
    print(max(state["moves"], key=lambda move: score(board, you, move)), flush=True)
