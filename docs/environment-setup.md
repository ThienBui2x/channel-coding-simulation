# Environment setup

This page describes how to set up the environment to build and run the project. It follows the appendix of the thesis report. The system runs on a virtual machine (Ubuntu, JupyterHub-based UniServer); the steps below are listed in the order of the dependencies. Paths are the report's example values — adjust them to your own machine.

## Emscripten and WebAssembly

Emscripten is installed with its SDK, `emsdk` (version 6.0.9). The SDK also provides Node.js and `npm` (version 10.9.4).

```bash
$ git clone https://github.com/emscripten-core/emsdk.git
$ cd emsdk
$ ./emsdk install latest
$ ./emsdk activate latest
```

The SDK tools must be on the `PATH`. The configuration is written to `~/.bashrc`. The terminals of JupyterHub do not load `.bashrc`, but `.profile`, so `.profile` must contain the line `source ~/.bashrc`.

## C++ compiler and CECCO library

The CECCO library is cloned from its repository, and the Clang compiler is installed with `apt`.

```bash
$ git clone https://github.com/christiansenger/cecco.git
$ sudo apt install clang
```

The installed compiler is Ubuntu clang 18.1.3 (target `x86_64-pc-linux-gnu`). The Makefile finds the library and the back-end files through two environment variables, which are exported in `~/.bashrc`:

```bash
export CECCO_LIB=/home/jovyan
export CECCO_WEB_ROOT=/home/jovyan/channel-coding-simulation
```

`CECCO_LIB` is the directory that contains the `cecco` folder, and `CECCO_WEB_ROOT` is the project root (see `INCLUDES` in the `Makefile`).

## Node.js server

The server uses Node.js and Express. In the project directory, `npm init -y` creates `package.json`, and `npm install express` adds Express, which creates `package-lock.json` and the folder `node_modules`. The full list of packages is in [Packages](packages.md).

The public address of the server is stored in the environment variable `CECCO_WEB_SERVER`, so the code does not change between machines:

```bash
$ echo 'export CECCO_WEB_SERVER="http://hopon.inue.science:3000"' >> ~/.bashrc
$ source ~/.bashrc
```

For a local run, the variable is set to `http://localhost:3000`, otherwise the frontend reads its address from `public/static-configs.json`.

## Job queue

The queue needs BullMQ with its Redis connection, a Redis server and a JSON library for the C++ code:

```bash
$ npm install bullmq ioredis
$ sudo apt install redis-tools redis-server
$ sudo apt install nlohmann-json3-dev
```

Redis must run before `server.js` starts. The UniServer is not booted with `systemd`, so `systemctl start redis` fails with the message that the system has not been booted with systemd as init system. Redis is therefore started as a daemon:

```bash
$ redis-server --daemonize yes
$ node server.js
```

## Build and run

With the environment variables set, build a module and start the server from the project root:

```bash
$ make wasm
$ npm start
```

`make wasm` compiles `app_bind.cpp` to `output/module.js` (plus `module.wasm`) with the flags described in [Backend](backend.md#working-principle-the-emscripten-compile-flags). The server listens on port 3000.

## Tunnel to the public server

The web server runs on the VM, which is not reachable from outside. *Chisel* is a TCP tunneling tool that forwards a port of the VM to a port of a remote machine, similar to an SSH tunnel but without SSH access. It provides no public URL, HTTPS or firewall bypass. The client is started on the VM:

```bash
$ wget https://github.com/jpillora/chisel/releases/download/v1.12.0/chisel_1.12.0_linux_amd64.gz
$ gunzip chisel_1.12.0_linux_amd64.gz && mv chisel_1.12.0_linux_amd64 chisel
$ chmod +x chisel
$ ./chisel client --auth tunnel:<KEY> hopon.inue.science:8080 R:3000:127.0.0.1:3000 &
```

- `client`: runs Chisel in client mode.
- `--auth tunnel:<KEY>`: authenticates to the remote Chisel server (replace `<KEY>` with the tunnel key).
- `hopon.inue.science:8080`: the address of the remote Chisel server.
- `R:3000:127.0.0.1:3000`: reverse forwarding. Port `3000` of the remote server leads to port `3000` of the VM.
- `&`: runs the process in the background.
