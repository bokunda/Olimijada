# Administration

Administrators have an **Admin** item in the menu. The first administrator is made by someone with access to the server: the user signs up first, and then `npm run admin -- username` is run in `api/`.

## Tournaments

- **Create tournament**: name, game, format (league or cup) and, if you like, a start time. Without one you start the tournament yourself. The time is in your own time zone.
- **Manage** opens the tournament. There you can start it, cancel it, withdraw a bot, or register the built-in bots to fill the places.
- If a match was not played because of a server error, **Retry matches that were not played** appears.

A cancellation cannot be undone.

## Users

- **Block** logs the user out at once, and their bots cannot join new matches or tournaments. Tournaments in progress are played to the end. You can unblock the user later.
- **New password** creates a password and shows it only once. Send it to the user and ask them to change it. All of their sessions end.

Administrators cannot block each other or reset each other's passwords.

## Invite code

Signing up needs the invite code, which is `INVITE_CODE` in `api/.env`. Give it only to people you trust, because their code runs on your computer. A bot is in a container with no network and no disk writes, but it shares the system kernel with the server. Restart the API after changing the code.
