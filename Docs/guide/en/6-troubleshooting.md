# Troubleshooting

## The bot loses

| Message | Cause and fix |
|---|---|
| Ran out of time | It computes for too long. In Python `flush=True` is often missing, so the move never arrives. |
| Crashed (exit code 1) | An error in the code. The description is in the bot's log below the moves. |
| Crashed (exit code 0) | The program ended after one move. It must read lines in a loop. |
| Crashed (exit code 134 or 137) | It used up the 96 MB of memory. |
| Answered something that is not a move | Something other than a number was printed. Send messages to stderr. |
| Illegal move | The number is not in `moves`. In connect four you send a column, not a cell. |
| Printed a move before its turn | The bot printed something before it received a line, for example two numbers for one move. |
| Printed too much | It sent more than about 1000 characters in one move. |

The quickest way to find a mistake is the editor: print intermediate results to stderr and click **Try it**.

## The site

| Message | What to do |
|---|---|
| Wait for your previous matches to finish | You already have the most matches allowed, a series or a trial in progress. |
| Your session has ended | Log in again. The code from the editor is waiting for you. |
| Too many attempts | Wait a minute. |
| The match was not played | An error on the server. The match does not count, so start it again. |
| The bot is in a tournament | Withdraw it or wait for the end, then delete it. |

## If you run the site

- **Matches are not played**: check that Docker is running and that the images `node:24-alpine` and `python:3.13-alpine` have been pulled.
- **The API does not start after an update**: in `api/` run `npm ci`, `npm run build` and `npm run db`.
- **The server is not responding**: check that the database (`docker compose up -d`) and the API (`npm --prefix api start`) are running.
