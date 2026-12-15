# Hosting Marion Mystery

From the project directory, build and start a public Mystery server with one command.

```sh
docker build -t marion-mystery . && docker run --rm -p 8787:8787 marion-mystery
```

Open http://localhost:8787 on the host, or open the host's LAN address on another device on the same Wi-Fi. Create a room and share its invite. Multiplayer rooms start with zero bots by default.

## Internet deployment

Run one server instance behind an HTTPS reverse proxy. Forward the website, the WebSocket upgrade at `/mystery`, and health checks at `/healthz` to port 8787. Preserve the original Host header and allow long-lived WebSocket connections. Browsers connect to the same public host using WSS. For example, this Caddyfile serves a domain whose DNS points to your proxy, with the game server running on the same machine.

```caddyfile
game.example.com {
    reverse_proxy 127.0.0.1:8787
}
```

When using this proxy on the Docker host, publish the container port with `-p 127.0.0.1:8787:8787`. Check the deployment by opening the HTTPS site, joining a room from a second browser, and fetching `/healthz`. Rooms live in memory. A restart ends active games. A disconnected player has 15 seconds to reconnect in the lobby and 60 seconds during a match.

## Running from source

```sh
npm ci
VITE_APP_MODE=public-mystery npm run build
SERVER_MODE=public-mystery npm run start:server
```

The public build and server require no secrets. Public mode serves the built client, game socket and health endpoint. The default HQ mode binds to localhost and provides the local-only `/hq-agents` socket.

| Setting | Purpose |
| --- | --- |
| `PORT` | HTTP and WebSocket port, default 8787 |
| `HOST` | Bind address, default 0.0.0.0 in public mode and localhost in HQ mode |
| `MYSTERY_STATIC` | Built client directory, default dist |
| `ALLOWED_ORIGINS` | Comma-separated exact browser origins, including scheme and any nonstandard port. By default the server accepts same-host browser origins. |
