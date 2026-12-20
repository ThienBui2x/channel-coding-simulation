# Packages

All packages used by the project, with their versions. The Node.js versions are taken from `package.json` (the declared range) and `package-lock.json` (the version actually installed, lockfile version 3).

## Node.js dependencies

| Package | Declared in `package.json` | Installed (`package-lock.json`) | Used for |
|---|---|---|---|
| `bcrypt` | ^6.0.0 | 6.0.0 | Password hashing (declared; use in this repo not verified — `server.js` does not require it) |
| `better-sqlite3` | ^13.0.3 | 13.0.3 | SQLite database (declared; use in this repo not verified — `server.js` does not require it) |
| `bullmq` | ^6.3.8 | 6.3.8 | Compile job queue, backed by Redis (`server.js`) |
| `express` | ^5.2.1 | 5.2.1 | Web server (`server.js`) |
| `express-session` | ^1.19.0 | 1.19.0 | Sessions (declared; use in this repo not verified — `server.js` does not require it) |
| `ioredis` | ^6.0.0 | 6.0.0 | Redis client for BullMQ (`server.js`) |
| `nodemailer` | ^10.0.10 | 10.0.10 | Email (declared; use in this repo not verified — `server.js` does not require it) |

The project itself is `channel-coding-simulation` version 1.0.0, started with `npm start` (`node server.js`).

Note the Node.js engine requirements from the lock file: `better-sqlite3` needs Node.js >= 22, `ioredis` and `nodemailer` need Node.js >= 20, `bcrypt` and `express` need Node.js >= 18.

## Frontend libraries (CDN, pinned in `public/home.html`)

| Library | Version | Loaded from | Used for |
|---|---|---|---|
| Plotly | 3.7.0 | `cdn.plot.ly/plotly-3.7.0.min.js` | Plotting the error curves |
| JSZip | 3.10.1 | `cdn.jsdelivr.net/npm/jszip@3.10.1` | Zipping exported configurations and results |
| QRious | 4.0.2 | `cdnjs.cloudflare.com/ajax/libs/qrious/4.0.2` | QR codes |

## Toolchain and system packages

| Package | Version | Source |
|---|---|---|
| Emscripten SDK (`emsdk`) | 6.0.9 | `github.com/emscripten-core/emsdk` |
| Node.js / npm (via emsdk) | 10.9.4 | Provided by the Emscripten SDK |
| Clang (`clang++-18`) | 18.1.3 (Ubuntu) | `apt install clang` |
| CECCO library | No version tag — cloned from Git | `github.com/christiansenger/cecco` |
| Redis server / `redis-tools` | Installed via apt | `apt install redis-tools redis-server` |
| `nlohmann-json3-dev` | Installed via apt | `apt install nlohmann-json3-dev` |
| Chisel | 1.12.0 | `github.com/jpillora/chisel` |

See [Environment setup](environment-setup.md) for the installation steps.
