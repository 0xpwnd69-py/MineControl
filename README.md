# 🎮 MineControl

[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Mineflayer](https://img.shields.io/badge/Powered%20by-Mineflayer-4B9CD3)](https://github.com/PrismarineJS/mineflayer)

> A web-controlled Mineflayer bot with live JS eval, hot-reload plugin system, real-time 3D world viewer, and a Discord chat bridge.

Control a Minecraft bot entirely from your browser. Write and reload plugins without ever restarting the server. Chat between Minecraft and Discord in real time.

---

## ✨ Features

- 🌐 **Password protected control panel** — nobody can access it without your password
- 💬 **Live console** — real-time log stream with chat, errors, and system events
- ⚡ **JS Eval** — run JavaScript against the live bot instantly from the browser
- 🔌 **Hot-reload plugins** — drop a `.js` file in `plugins/` and it loads automatically, edit it and it reloads on save — no restarts ever
- 🌍 **3D World Viewer** — real-time prismarine-viewer embedded in the panel
- 📊 **Live stats** — health, food, position, ping, gamemode
- 🎒 **Inventory viewer** — see everything the bot is carrying
- 🧭 **Navigation** — D-pad controls + pathfinder GoTo X/Y/Z
- 🤖 **Auto-login** — automatically sends `/login` for cracked/AuthMe servers
- 🔁 **Auto-8b8t** — automatically sends `/8b8t` when bot is on the login server
- 📡 **Discord chat bridge** — two-way chat between Minecraft and Discord with rank detection and DM support

---

## 🚀 Quick Start

**Requirements:** [Node.js](https://nodejs.org) 22 or newer

```bash
git clone https://github.com/0xpwnd69-py/MineControl
cd MineControl
npm install
cp .env.example .env
# Set PANEL_PASSWORD in .env before starting the panel.
npm start
```

Open **http://127.0.0.1:3000** and sign in with the password from `.env`. The HTTP Basic username can be any non-sensitive label. Fill in the server details and click **Connect**.

---

## ⚙️ Environment Variables

Never hardcode secrets in your code. Use environment variables instead:

| Variable | Description |
|---|---|
| `PANEL_PASSWORD` | Required unique password, at least 16 characters |
| `DISCORD_TOKEN` | Your Discord bot token |
| `DISCORD_CHANNEL_ID` | Channel ID for the chat bridge |
| `DISCORD_WEBHOOK_URL` | Webhook URL for nicer looking messages (optional) |
| `MC_PASSWORD` | Minecraft account password for auto-login |
| `PORT` | Loopback-only panel port (default: `3000`) |
| `ENABLE_WORLD_VIEWER` | Set to `1` to explicitly start the optional world viewer on bot connect |
| `VIEWER_PORT` | Optional viewer port (default: the panel port plus one) |

For local development, copy `.env.example` to `.env` and fill in your values (the server loads it automatically with `dotenv`):
```
PANEL_PASSWORD=
DISCORD_TOKEN=your_token
DISCORD_CHANNEL_ID=your_channel_id
MC_PASSWORD=your_mc_password
```

---

## 🔌 Plugin System

Plugins live in the `plugins/` folder. The server watches this folder — any file you add, edit, or delete is picked up **instantly** with no restart. You can also write plugins directly from the **Plugins tab** in the browser.

### Included Plugins

| Plugin | Description |
|---|---|
| `auto-login.js` | Auto sends `/login <password>` for AuthMe servers |
| `auto-afk.js` | Jumps every 30 seconds so the bot doesn't get kicked for being AFK |
| `8b8t.js` | Auto sends `/8b8t` when bot is on the login island |

### Writing a Plugin

```js
let interval = null;

module.exports = {
  load(bot, log, broadcast) {
    log('info', 'my plugin loaded!', 'my-plugin');

    interval = setInterval(() => {
      // do something every 30 seconds
    }, 30000);
  },

  unload(bot) {
    // always clean up or things stack up on hot-reload
    clearInterval(interval);
    interval = null;
  }
};
```

**Available in every plugin:**
- `bot` — full Mineflayer bot instance
- `log(level, msg, source)` — logs to the web console
- `broadcast(type, data)` — sends a WebSocket event to all browser clients

---

## 📡 Discord Chat Bridge

Two-way chat between Minecraft and Discord with smart formatting:

| Message Type | Discord Format |
|---|---|
| Normal player | `` `Player1: hello` `` |
| Ranked player | `` `[Owner] Player2: hello` `` |
| Server message | `` `[Server] Use /login ...` `` |
| Incoming DM | `` `📨 [DM from Player] hey` `` |
| Outgoing DM | `` `📤 [DM to Player] hey` `` |

**Features:**
- Automatically detects 8b8t ranks (`Ultra`, `Pro+`, `Basic`, `SE`, `Mini`, `Pro`)
- Links never embed in Discord
- Never accidentally pings `@everyone`
- Webhook support for player avatars

**Setup:**
1. Go to [discord.com/developers](https://discord.com/developers) → New Application → Bot
2. Enable **Message Content Intent**
3. Copy token → add as `DISCORD_TOKEN` environment variable
4. Right click your channel → Copy ID → add as `DISCORD_CHANNEL_ID`
5. Optionally create a Webhook in channel settings for nicer messages

---

## 🧑‍💻 JS Eval

Run any JavaScript against the live bot from the **JS Eval** tab:

```js
// Follow nearest player
const { GoalFollow } = goals;
const player = Object.values(bot.players)
  .find(p => p.entity && p.username !== bot.username);
bot.pathfinder.setGoal(new GoalFollow(player.entity, 2), true);
return `Following ${player.username}`;
```

Available globals: `bot`, `pathfinder`, `goals`, `Movements`, `log`

---

## 📁 File Structure

```
MineControl/
├── server.js            # Express + WebSocket server, bot & plugin manager
├── discord-bridge.js    # Discord chat bridge
├── package.json
├── .env.example         # Environment variable template
├── plugins/
│   ├── auto-login.js    # Auto /login for cracked servers
│   ├── auto-afk.js      # Anti-AFK jump loop
│   └── 8b8t.js          # Auto /8b8t on login island
└── public/
    └── index.html       # Web control panel
```

---

## Panel access

The control panel listens on IPv4 loopback. Sign in before using the live log stream. Its WebSocket handshake checks the panel origin and a session cookie that the dashboard refreshes before connecting.

The optional Prismarine viewer is a separate listener without panel authentication. Leave it disabled on shared networks. Enable it only in an isolated environment where you control access to the viewer port.

Run `npm test` to check the panel's HTTP and WebSocket access rules. These tests use mock requests and do not connect the bot to a server.

---

## 📦 Built With

- [Mineflayer](https://github.com/PrismarineJS/mineflayer) — Minecraft bot framework
- [mineflayer-pathfinder](https://github.com/PrismarineJS/mineflayer-pathfinder) — Pathfinding
- [prismarine-viewer](https://github.com/PrismarineJS/prismarine-viewer) — 3D world viewer
- [discord.js](https://discord.js.org) — Discord bot
- [Express](https://expressjs.com) — Web server
- [chokidar](https://github.com/paulmillr/chokidar) — File watcher for hot-reload
- [CodeMirror](https://codemirror.net) — In-browser code editor

---

## 📄 License

MIT © [0xPwnd](https://github.com/0xpwnd69-py) — see [LICENSE](LICENSE).
