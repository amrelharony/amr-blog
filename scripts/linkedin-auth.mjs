// Run locally with "node scripts/linkedin-auth.mjs". Only the production worker
// exchanges the authorization code, verifies the member and stores credentials.
import { execFile } from "node:child_process";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const origin = "http://localhost:8765";
const endpoint = "https://fintechbilinguals.amrelharony.com/api/publishing/authorize";
const commandOptions = { windowsHide: true, shell: false, timeout: 20_000 };
const failed = "LinkedIn renewal could not be confirmed. Run the helper again to retry.";
const success = "LinkedIn access verified and saved. You can close this tab.";

function openBrowser(exec, url) {
  if (process.platform === "win32") {
    const launcher = join(process.env.SystemRoot || "C:\\Windows", "System32", "rundll32.exe");
    return exec(launcher, ["url.dll,FileProtocolHandler", url], commandOptions);
  }
  return exec(process.platform === "darwin" ? "open" : "xdg-open", [url], commandOptions);
}

async function waitForClientId(post) {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    const response = await post({ action: "start" }, Math.max(1, deadline - Date.now()));
    if (response.status === 200) {
      const { clientId, ok } = await response.json();
      if (ok === false || typeof clientId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(clientId)) break;
      return clientId;
    }
    if (![401, 404].includes(response.status)) break;
    await response.body?.cancel();
    const pause = Math.min(2000, Math.max(0, deadline - Date.now()));
    await new Promise((resolve) => setTimeout(resolve, pause));
  }
  throw new Error("LinkedIn sign-in was not prepared.");
}

async function verify(post, code) {
  const response = await post({ action: "finish", code }, 65_000);
  const result = await response.json();
  if (response.status === 200 && result.ok === true) return success;
  // Never echo provider errors, identity details or unrecognized reason strings.
  if (result.reason === "account_mismatch")
    return "Please retry using the original LinkedIn posting account.";
  if (result.reason === "missing_permission")
    return "Please retry and approve posting access for the LinkedIn account.";
  return failed;
}

export async function renewLinkedIn({
  exec = promisify(execFile), request = fetch, listen = createServer, log = console.log,
  manual = false,
} = {}) {
  const bearer = randomBytes(32).toString("hex");
  const digest = createHash("sha256").update(bearer).digest("hex");
  const controller = new AbortController();
  const post = (body, ms) => request(endpoint, {
    method: "POST", redirect: "error", cache: "no-store",
    headers: { Authorization: "Bearer " + bearer, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.any([controller.signal, AbortSignal.timeout(ms)]),
  });

  let state, authorization, timer, complete;
  const done = new Promise((resolve) => { complete = resolve; });
  const server = listen({ requestTimeout: 15_000, headersTimeout: 10_000 }, async (req, res) => {
    const reply = (status, message, headers = {}) => {
      res.writeHead(status, {
        "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
        Connection: "close", ...headers,
      });
      res.end(message);
    };
    if (req.method !== "GET" || req.headers.host !== "localhost:8765" || !state)
      return reply(404, "No active request here.");
    // Manual fallback accepts only a direct navigation, with no parameters.
    if (req.url === "/start" && (req.headers["sec-fetch-site"] ?? "none") === "none")
      return reply(302, "Opening LinkedIn.", { Location: authorization });
    if (!req.url.startsWith("/callback?")) return reply(404, "Unknown path.");
    const params = new URLSearchParams(req.url.slice("/callback?".length));
    const incoming = params.getAll("state");
    if (incoming.length !== 1 || !/^[a-f0-9]{64}$/.test(incoming[0]) ||
        !timingSafeEqual(Buffer.from(incoming[0]), Buffer.from(state)))
      return reply(400, "Invalid sign-in request.");

    // Claim the callback before yielding, even if the user declined permission.
    state = authorization = undefined;
    const codes = params.getAll("code");
    let message = "LinkedIn sign-in was cancelled or incomplete.";
    if (!params.has("error") && codes.length === 1 && codes[0].trim() && codes[0].length <= 6000) {
      try {
        message = await verify(post, codes[0]);
      } catch {
        message = failed;
      }
    }
    reply(message === success ? 200 : 400, message);
    complete(message);
  });
  try {
    const ready = once(server, "listening");
    server.listen(8765, "127.0.0.1");
    await ready;
    timer = setTimeout(() => {
      state = authorization = undefined;
      controller.abort();
      server.closeAllConnections();
      complete("LinkedIn sign-in timed out. Run the helper again to retry.");
    }, 12 * 60_000);
    await exec("gh", [
      "workflow", "run", "publish-linkedin.yml", "-R", "amrelharony/amr-blog",
      "--ref", "master", "-f", "connection_hash=" + digest,
    ], commandOptions);
    log("Waiting for the production worker to prepare sign-in.");
    const clientId = await waitForClientId(post);
    state = randomBytes(32).toString("hex");
    authorization = "https://www.linkedin.com/oauth/v2/authorization?" + new URLSearchParams({
      response_type: "code", client_id: clientId, redirect_uri: origin + "/callback",
      state, scope: "openid profile w_member_social",
    });
    log("Sign in as the original LinkedIn posting member. If the browser stays closed, open " + origin + "/start");
    // A desktop without a registered URL handler can use the fallback above.
    try {
      if (!manual) await openBrowser(exec, authorization);
    } catch {
      log("Open the local link above in your desktop browser.");
    }
    const message = await done;
    log(message);
    return message === success;
  } catch {
    log("Could not start sign-in. Check port 8765, GitHub CLI access and the workflow, then retry.");
    return false;
  } finally {
    clearTimeout(timer);
    controller.abort();
    server.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  renewLinkedIn({ manual: process.argv.includes("--manual") }).then((ok) => { process.exitCode = ok ? 0 : 1; }).catch(() => {
    console.error(failed);
    process.exitCode = 1;
  });
}
