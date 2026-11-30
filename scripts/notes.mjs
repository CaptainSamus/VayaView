// Keeps the private AI notes (AGENTS.md) in step between your computers, through the PRIVATE repo
// github.com/CaptainSamus/VayaView-notes. The notes hold home IPs and paths, so they never go into
// this public repo (AGENTS.md, CLAUDE.md and GEMINI.md are git-excluded here).
//
//   node scripts/notes.mjs pull   get the latest notes onto this computer (first time: clones them)
//   node scripts/notes.mjs push   send this computer's notes up
//
// Uses your normal git sign-in. The notes repo lives in .notes/ (ignored by this repo).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const REPO = "https://github.com/CaptainSamus/VayaView-notes.git";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([a-z]:)/i, "$1")), "..");
const dir = path.join(root, ".notes");
const NOTES = ["AGENTS.md"]; // the one notes file every agent reads
const POINTER = (who) => `# Notes for ${who}\n\nAll project notes live in AGENTS.md (shared with every AI agent). Keep notes there, not here.\n\n@AGENTS.md\n`;
const git = (...args) => execFileSync("git", ["-C", dir, ...args], { stdio: "inherit" });

const read = (...args) => { try { return execFileSync("git", args, { encoding: "utf8" }).trim(); } catch { return ""; } };

function ensureClone() {
  if (!fs.existsSync(path.join(dir, ".git"))) execFileSync("git", ["clone", REPO, dir], { stdio: "inherit" });
  // Commits need a name; use the one this project already commits with (or GitHub's private address).
  if (!read("-C", dir, "config", "user.email")) {
    git("config", "user.name", read("-C", root, "config", "user.name") || "CaptainSamus");
    git("config", "user.email", read("-C", root, "config", "user.email") || "CaptainSamus@users.noreply.github.com");
  }
}

// Keep the agent pointer files and the git excludes in place on every computer.
function ensurePointers() {
  for (const [file, who] of [["CLAUDE.md", "Claude"], ["GEMINI.md", "Gemini"]]) {
    const target = path.join(root, file);
    if (!fs.existsSync(target)) fs.writeFileSync(target, POINTER(who));
  }
  const exclude = path.join(root, ".git", "info", "exclude");
  if (fs.existsSync(path.dirname(exclude))) {
    const text = fs.existsSync(exclude) ? fs.readFileSync(exclude, "utf8") : "";
    const missing = ["AGENTS.md", "CLAUDE.md", "GEMINI.md"].filter((name) => !text.split(/\r?\n/).includes(name));
    if (missing.length) fs.appendFileSync(exclude, (text.endsWith("\n") || !text ? "" : "\n") + missing.join("\n") + "\n");
  }
}

const command = process.argv[2];
if (command === "pull") {
  ensureClone();
  git("pull", "--ff-only");
  for (const name of NOTES) {
    const from = path.join(dir, name);
    if (!fs.existsSync(from)) continue;
    const to = path.join(root, name);
    if (fs.existsSync(to) && fs.readFileSync(to, "utf8") !== fs.readFileSync(from, "utf8")) {
      fs.copyFileSync(to, `${to}.before-pull`); // this computer's old copy, just in case
    }
    fs.copyFileSync(from, to);
  }
  ensurePointers();
  console.log("Notes are up to date on this computer.");
} else if (command === "push") {
  ensureClone();
  git("pull", "--ff-only");
  for (const name of NOTES) {
    const from = path.join(root, name);
    if (fs.existsSync(from)) fs.copyFileSync(from, path.join(dir, name));
  }
  git("add", "-A");
  if (!read("-C", dir, "status", "--porcelain")) {
    console.log("No changes to send.");
    process.exit(0);
  }
  git("commit", "-m", `Notes from ${process.env.COMPUTERNAME ?? "a computer"}, ${new Date().toISOString().slice(0, 10)}`);
  git("push");
  console.log("Notes sent.");
} else {
  console.log("Use: node scripts/notes.mjs pull   or   node scripts/notes.mjs push");
}
