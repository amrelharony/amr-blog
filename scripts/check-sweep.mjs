// Validate the cron response locally. Never log the body or retry publishing.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function checkSweep(body, status, preflight) {
  if (status === "401") return "Cron authentication failed. Check the GitHub and Vercel secret match.";
  if (status === "no response") return "The sweep did not respond.";
  if (preflight) {
    return status === "200" && body?.checkOnly === true && body.ok === true
      ? null : "The read-only database check failed or returned an unexpected response.";
  }
  if (body?.checkOnly !== false) return "Expected a full sweep response.";
  const errors = [];
  if (status !== "200") errors.push("HTTP request");
  if (!Number.isInteger(body.status) || body.status < 200 || body.status >= 300) errors.push("database ping");
  if (body.publishOk !== true) errors.push("scheduled publishing");
  const counts = body.notifications;
  const failures = ["queryErrors", "failed", "unconfigured", "refused", "down"];
  if (body.notificationsOk !== true || failures.some(key => counts?.[key] !== 0)) {
    const reasons = failures.filter(key => counts?.[key] > 0);
    errors.push("notification sweep" + (reasons.length ? " (" + reasons.join(", ") + ")" : ""));
  }
  if (body.ok !== true && !errors.length) errors.push("overall sweep");
  return errors.length ? "Unsuccessful or invalid result for " + errors.join(", ") + "." : null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , file, status, mode] = process.argv;
  const preflight = mode === "true";
  let body;
  try {
    body = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    // Missing, invalid and non-JSON responses all fail closed.
  }
  const problem = checkSweep(body, status, preflight);
  if (problem) {
    console.error("::error title=Publishing check failed::" + problem);
    process.exitCode = 1;
  } else {
    console.log(preflight
      ? "Authenticated database check passed. No publishing or delivery attempted."
      : "Scheduled publishing and notification sweep succeeded.");
  }
}
