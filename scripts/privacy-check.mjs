import { readFile, readdir, stat } from "node:fs/promises";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const skippedDirectories = new Set([
  ".git",
  ".next",
  ".sites-runtime",
  ".vinext",
  ".wrangler",
  "dist",
  "node_modules",
  "outputs",
  "work",
]);

const forbiddenBinaryExtensions = new Set([
  ".aac",
  ".db",
  ".flac",
  ".m4a",
  ".mp3",
  ".ogg",
  ".sqlite",
  ".sqlite3",
  ".wav",
  ".zip",
]);

const textExtensions = new Set([
  "",
  ".css",
  ".html",
  ".js",
  ".json",
  ".jsonc",
  ".md",
  ".mjs",
  ".mts",
  ".sh",
  ".sql",
  ".svg",
  ".toml",
  ".ts",
  ".tsx",
  ".txt",
  ".yaml",
  ".yml",
]);

const forbiddenContent = [
  ["personal identity or canon term", /\b(?:Annie|Dorian|Kai|Maria|annie377|TPN|The Static)\b/i],
  ["live Sites project/version/deployment identifier", /\bappg(?:prj|ver|dep)_[a-z0-9]+\b/i],
  ["hosted Sites URL", /\b[a-z0-9-]+\.chatgpt\.site\b/i],
  ["Sites authorization or bypass marker", /\b(?:oai-sites-authorization|siwc_bypass)\b/i],
  ["GitHub token", /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/],
  ["OpenAI-style secret token", /\bsk-[A-Za-z0-9_-]{20,}\b/],
  ["cloud credential", /\b(?:AIza[0-9A-Za-z_-]{20,}|AKIA[0-9A-Z]{16})\b/],
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];

// This exact public project identity is safe to publish. Mask it before the
// personal-name scan so a canonical repository URL does not create a false
// positive while bare private/canon names remain forbidden.
const allowedPublicIdentifiers = ["Annie-KDE"];

const allowedEmails = new Set(["seedy@sites.test"]);
const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const findings = [];

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory() && skippedDirectories.has(entry.name)) continue;
    const absolutePath = resolve(directory, entry.name);
    const relativePath = relative(root, absolutePath).split(sep).join("/");

    if (entry.isDirectory()) {
      await walk(absolutePath);
      continue;
    }
    if (!entry.isFile()) continue;

    const extension = extname(entry.name).toLowerCase();
    const lowerPath = relativePath.toLowerCase();
    if (
      (entry.name.startsWith(".env") && entry.name !== ".env.example") ||
      entry.name.startsWith(".dev.vars") ||
      lowerPath === ".openai/hosting.json"
    ) {
      findings.push(`${relativePath}: private local configuration must not be published`);
    }
    if (forbiddenBinaryExtensions.has(extension)) {
      findings.push(`${relativePath}: personal media, database, or archive file is not allowed`);
    }

    if (extension === ".png") {
      await checkPngMetadata(absolutePath, relativePath);
    }

    if (!textExtensions.has(extension) || relativePath === "scripts/privacy-check.mjs") continue;
    const content = await readFile(absolutePath, "utf8");
    const contentForForbiddenScan = allowedPublicIdentifiers.reduce(
      (sanitized, identifier) => sanitized.replaceAll(identifier, "PUBLIC_PROJECT_OWNER"),
      content,
    );
    for (const [label, pattern] of forbiddenContent) {
      if (pattern.test(contentForForbiddenScan)) findings.push(`${relativePath}: contains ${label}`);
      pattern.lastIndex = 0;
    }
    for (const match of content.matchAll(emailPattern)) {
      if (!allowedEmails.has(match[0].toLowerCase())) {
        findings.push(`${relativePath}: contains an email address (${match[0]})`);
      }
    }
  }
}

async function checkPngMetadata(absolutePath, relativePath) {
  const info = await stat(absolutePath);
  if (info.size < 12) return;
  const buffer = await readFile(absolutePath);
  const signature = buffer.subarray(0, 8).toString("hex");
  if (signature !== "89504e470d0a1a0a") return;

  const metadataChunks = [];
  for (let offset = 8; offset + 12 <= buffer.length; ) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
    if (["eXIf", "iCCP", "iTXt", "tEXt", "zTXt"].includes(type)) metadataChunks.push(type);
    offset += 12 + length;
  }
  if (metadataChunks.length) {
    findings.push(`${relativePath}: contains PNG metadata chunks (${[...new Set(metadataChunks)].join(", ")})`);
  }
}

await walk(root);

if (findings.length) {
  console.error("Privacy check failed:\n");
  for (const finding of findings) console.error(`- ${finding}`);
  process.exitCode = 1;
} else {
  console.log("Privacy check passed: no personal source data, live deployment IDs, credentials, or bundled audio found.");
}
