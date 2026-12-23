import { spawn } from "node:child_process";
import { appEnv } from "./fixtures";
import "./backends";

const PORT = process.argv[2] ?? "3000";

const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--port", PORT], {
  stdio: "inherit",
  env: { ...process.env, ...appEnv },
});
next.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => next.kill(signal));
