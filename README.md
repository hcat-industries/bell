# Bell

Bell is the web app for Bell: encrypted chat, voice, Moments, Spaces and Settings.
It runs on any modern browser and is wrapped by `bell-desktop` and `bell-mobile`.

Status: Phase 2-4 in progress. Chat, Moments, voice loopback, Spaces and Settings work. The app talks to a Bell Relay (see `bell-relay`). The default Relay is `cloud.bell`.

## Requirements

- Node.js 22 or newer
- A running Bell Relay (default `Main.bell` in the cloud, or your own)

## Develop

```bash
npm install
npm run dev
```

Vite proxies `/v1` and `/admin` to `http://127.0.0.1:8787` for local development.

## Build

```bash
npm run build
npm run typecheck
npm run lint
```

The build output is in `dist/`. The cloud deploy uploads `dist/`.

## Connect to a Relay

On the sign-in screen you can choose:

- `Main.bell (cloud)` — the default cloud Relay.
- `Your server` — enter your own Relay URL.

## Features

- Username + password accounts. No phone number.
- End-to-end encrypted 1:1 chat (Talkalot Double Ratchet).
- Username search on the same Relay.
- GIF picker (key stays on the Relay).
- Moments (short posts that expire).
- Voice call demo (sealed frames, loopback).
- Spaces (communities with front page, channels, forum, voice, chat, showcase).
- Settings (account, theme, sign out).

## License

MIT. See [LICENSE](LICENSE).