/**
 * Force every listening socket in this process onto 127.0.0.1.
 *
 * Why this exists: Remotion Studio has no host flag, and `getPortConfig()` in
 * @remotion/renderer hardcodes `'0.0.0.0'`, so a plain
 * `npx remotion studio` is reachable from the LAN (and over Tailscale), not just
 * from the machine. On a project that must stay local, that is the wrong default
 * and there is nothing to configure.
 *
 * Used via NODE_OPTIONS so it is inherited by the CLI and anything it spawns:
 *   NODE_OPTIONS="--require $PWD/scripts/force-loopback.cjs" npx remotion studio ...
 * or just: bash scripts/studio-local.sh
 *
 * Verification (must be: loopback yes, LAN no):
 *   ss -ltn | grep 3100                  -> 127.0.0.1:3100
 *   curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3100/   -> 200
 *   curl -s http://<lan-ip>:3100/        -> connection refused
 *
 * This is a local preview shim only; CI does not set NODE_OPTIONS and is unaffected.
 */
const net = require("net");

const LOCAL = "127.0.0.1";
const originalListen = net.Server.prototype.listen;

net.Server.prototype.listen = function patchedListen(...args) {
  // object form: server.listen({port, host, ...}, cb)
  if (args.length > 0 && args[0] !== null && typeof args[0] === "object") {
    const opts = { ...args[0] };
    if ("host" in opts || opts.port !== undefined) {
      opts.host = LOCAL;
    }
    args[0] = opts;
  } else if (typeof args[0] === "number" || typeof args[0] === "string") {
    // (port), (port, cb) or (path) forms carry no host: leave them alone,
    // (port, host, ...) gets the host replaced.
    if (typeof args[1] === "string" && args[1].length > 0 && !/^[0-9]+$/.test(args[1])) {
      args[1] = LOCAL;
    }
  }
  return originalListen.apply(this, args);
};
