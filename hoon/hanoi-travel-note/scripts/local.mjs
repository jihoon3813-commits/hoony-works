import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
process.chdir(root);
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error("Node.js 22.13.0 이상이 필요합니다. 24 LTS를 권장합니다.");
  process.exit(1);
}
const args = process.argv.slice(2);
if (!["dev", "migrate"].includes(args[0]))
  throw Error("Expected dev or migrate");
process.env.WRANGLER_SEND_METRICS = "false";
process.env.CLOUDFLARE_CF_FETCH_ENABLED = "false";
const migration = spawnSync(
  process.execPath,
  [
    "./node_modules/wrangler/bin/wrangler.js",
    "d1",
    "migrations",
    "apply",
    "DB",
    "--config",
    "wrangler.jsonc",
    "--local",
    "--persist-to",
    ".wrangler/state",
  ],
  {
    cwd: root,
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, CI: "1" },
  },
);
if (migration.error) throw migration.error;
if (migration.status !== 0) process.exit(migration.status ?? 1);

if (args[0] === "dev") {
  const { createServer } = await import("vite");
  const port = Number(process.env.PORT || 5173);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("PORT 값이 올바르지 않습니다.");
  const server = await createServer({
    server: {
      host: "127.0.0.1",
      port,
      strictPort: true,
      open: args.includes("--open"),
    },
  });
  await server.listen();
  server.printUrls();
  server.bindCLIShortcuts({ print: true });
}
