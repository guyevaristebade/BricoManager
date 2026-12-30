// Lance le site et l'API dans un seul service. L'API n'écoute que sur 127.0.0.1 : on n'y accède que par le site.
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const server = path.join(root, "server");
const web = path.join(root, "web");
const node = process.execPath;

const prepare = (...args) => {
  const { status } = spawnSync(node, args, { cwd: server, stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
};
prepare("node_modules/prisma/build/index.js", "migrate", "deploy");
prepare("node_modules/tsx/dist/cli.mjs", "prisma/seed.ts");

const children = [
  spawn(node, ["dist/server.js"], {
    cwd: server,
    stdio: "inherit",
    env: { ...process.env, PORT: "3001", HOST: "127.0.0.1" },
  }),
  spawn(
    node,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "0.0.0.0",
      "-p",
      process.env.PORT ?? "3000",
    ],
    {
      cwd: web,
      stdio: "inherit",
    },
  ),
];

// Si l'un s'arrête, tout s'arrête : l'hébergeur relance alors le service complet.
const stop = (signal) => children.forEach((child) => child.kill(signal));
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => stop(signal));
children.forEach((child) =>
  child.on("exit", (code) => {
    process.exitCode ||= code ?? 0;
    stop("SIGTERM");
  }),
);
