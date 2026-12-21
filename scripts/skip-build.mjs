import { execFileSync } from "node:child_process";

// Skip only non-runtime diffs since the last successful deployment. Renames
// must check both paths. Unknown base, empty diff or manual redeploy builds.
process.exitCode = 1;
const previous = process.env.VERCEL_GIT_PREVIOUS_SHA;
if (/^[a-f0-9]{40}$/i.test(previous ?? "")) {
  try {
    const names = execFileSync("git", [
      "diff", "--no-renames", "--name-only", "-z", previous, "HEAD", "--",
    ], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\0").filter(Boolean);
    const tooling = /^(?:\.github\/|(?:AGENTS|README)\.md$|lib\/.+\.test\.ts$)/;
    if (names.length && names.every(file => tooling.test(file))) {
      console.log("Only development files changed. Skipping deployment.");
      process.exitCode = 0;
    }
  } catch {
    console.log("No reliable previous commit. Continuing deployment.");
  }
}
