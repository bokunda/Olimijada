# Wins if it can, blocks if it must, otherwise plays as close to the centre as possible.
# Input, one line per move: {"game": "CONNECT_FOUR", "board": [42 cells], "you": "O", "moves": [...]}
# Cells go left to right, top to bottom. Output: a column from 0 to 6.
import json
import sys


def drop(board, column, mark):
    """Returns the new board, or None if the column is full."""
    for cell in range(35 + column, -1, -7):
        if board[cell] is None:
            return board[:cell] + [mark] + board[cell + 1:]
    return None


def wins(board, mark):
    for row in range(6):
        for col in range(7):
            for dr, dc in ((0, 1), (1, 0), (1, 1), (1, -1)):
                if row + 3 * dr < 6 and 0 <= col + 3 * dc < 7:
                    if all(board[(row + i * dr) * 7 + col + i * dc] == mark for i in range(4)):
                        return True
    return False


def choose(board, you):
    opponent = "O" if you == "X" else "X"
    free = [column for column in (3, 2, 4, 1, 5, 0, 6) if board[column] is None]
    for mark in (you, opponent):
        for column in free:
            if wins(drop(board, column, mark), mark):
                return column
    return free[0]


for line in sys.stdin:
    state = json.loads(line)
    print(choose(state["board"], state["you"]), flush=True)
