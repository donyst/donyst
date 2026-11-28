// Shared headless-Chrome plumbing for the card scripts.
//
// Chrome refuses to start inside a container or CI runner with its SUID sandbox
// unless the helper binary is root-owned with mode 4755. GitHub's runners are
// not, so `--no-sandbox` is required there. It is *not* applied on a normal
// workstation, where the sandbox is doing real work.

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];

export function chromeBin() {
  const hit = CANDIDATES.filter(Boolean).find((p) => existsSync(p));
  if (!hit) throw new Error("Chrome/Edge not found; set CHROME_PATH");
  return hit;
}

// Sandbox only when it can actually work: root-owned chrome-sandbox, or a
// non-Linux host where the SUID helper is not part of startup.
function needsNoSandbox(chrome) {
  if (process.platform !== "linux") return false;
  if (process.env.CI || process.env.ACTIONS_RUNNER) return true;
  try {
    const helper = resolve(chrome, "..", "chrome-sandbox");
    return !existsSync(helper);
  } catch {
    return true;
  }
}

export const CHROME = chromeBin();

export const FLAGS = [
  "--headless=new",
  "--disable-gpu",
  "--hide-scrollbars",
  "--no-first-run",
  "--no-default-browser-check",
  "--disable-extensions",
  "--disable-dev-shm-usage",
  ...(needsNoSandbox(CHROME) ? ["--no-sandbox"] : []),
];

export const fileUrl = (p) => "file:///" + resolve(p).replace(/\\/g, "/");

// Run Chrome and return its stdout. `extra` is appended after the shared flags.
export function runChrome(extra, { encoding = "utf8", maxBuffer = 1 << 26 } = {}) {
  return execFileSync(CHROME, [...FLAGS, ...extra], {
    encoding,
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer,
  });
}
