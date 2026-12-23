# Running Olimijada on a server

You need a Linux server with [Docker Engine](https://docs.docker.com/engine/install/) 26 or newer, 2 GB of memory, and a domain name pointing to it. Ports 80 and 443 must be open.

**Use a server that runs nothing else.** The API controls Docker so that it can start bots, and whoever controls Docker controls the server. Bots are isolated from the network and the disk, but they share the kernel with the server, so give the invite code only to people you trust.

## First start

1. Get the code: `git clone https://github.com/bokunda/Olimijada.git && cd Olimijada/deploy`
2. Copy `.env.example` to `.env` and fill it in. Set `SITE_ADDRESS` to your domain name.
3. Start it: `docker compose up -d --build --wait web`
4. Open the site and sign up with the invite code.
5. Make yourself an administrator: `docker compose exec api npm run admin -- username`

The HTTPS certificate is created and renewed by itself. Database changes are applied on every start.

To try it on your own computer, leave `SITE_ADDRESS=:80` and open http://localhost. Logging in without HTTPS works only on `localhost`.

## Update

```
git pull
docker compose up -d --build --wait web
```

Matches in progress are played again after the restart.

## Backup

Everything worth keeping is in the database.

```
docker compose exec -T postgres pg_dump -U olimijada -Fc olimijada > olimijada.dump
```

Copy the file off the server. To restore it, with the application stopped (`docker compose stop web api`):

```
docker compose exec -T postgres pg_restore -U olimijada -d olimijada --clean --if-exists < olimijada.dump
docker compose up -d --wait web
```

## When something is wrong

- Status: `docker compose ps -a`
- Logs: `docker compose logs --tail 100 api`
- Stop: `docker compose down`. The data stays. Adding `-v` **deletes the database**.

`POSTGRES_PASSWORD` is used only when the database is first created. Changing it in `.env` later does not change it in the database. Changing `JWT_SECRET` logs everyone out.
