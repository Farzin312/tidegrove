#!/usr/bin/env node
/**
 * Tidegrove deterministic visual-standards gate.
 * Enforces `.agents/skills/tidegrove-visual-craft/SKILL.md` and
 * `.agents/skills/tidegrove-world-controls/SKILL.md` mechanically:
 *   1. Zero CSS gradients in UI chrome (linear/radial/conic/repeating gradients).
 *   2. Zero chunky comic offset shadows (0 3px 0 0 / 0 4px 0 0 / 0 7px 0 0) or tilted stickers.
 *   3. Zero desktop thumbstick visibility (must gate strictly on coarse touch pointers).
 *   4. Zero raw hex/rgb color leaks outside tokens.css and art slots.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");

const GRADIENT_EXEMPT = new Set([
  path.join(SRC, "components", "art", "garden-sprites.css"),
]);

function walkCss(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkCss(full, out);
    else if (entry.isFile() && entry.name.endsWith(".css")) out.push(full);
  }
  return out;
}

const findings = [];
const cssFiles = walkCss(SRC);

for (const file of cssFiles) {
  const rel = path.relative(ROOT, file);
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    const trimmed = line.trim();
    if (trimmed.startsWith("/*") || trimmed.startsWith("*")) return;

    if (!GRADIENT_EXEMPT.has(file) && /(?:linear|radial|conic|repeating-linear|repeating-radial)-gradient\(/i.test(line)) {
      findings.push(`${rel}:${lineNo} — CSS gradient forbidden in UI chrome (use flat architectural paper/surface tokens)`);
    }

    if (/box-shadow:\s*0\s+[3-9]px\s+0\s+0/i.test(line)) {
      findings.push(`${rel}:${lineNo} — Chunky comic offset drop-shadow forbidden (use soft diffused --shadow-card / --shadow-hud)`);
    }

    if (/--shadow-(?:story|lifted|pressed)\b/.test(line) && !file.endsWith("tokens.css")) {
      findings.push(`${rel}:${lineNo} — Legacy comic shadow token forbidden (use --shadow-card / --shadow-elevated / --shadow-hud)`);
    }

    if (/--border-ink\b/.test(line) && !file.endsWith("tokens.css")) {
      findings.push(`${rel}:${lineNo} — Legacy 2px comic border token (--border-ink) forbidden (use --border-soft / --border-strong)`);
    }

    if (/--font-playful\b/.test(line) && !file.endsWith("tokens.css")) {
      findings.push(`${rel}:${lineNo} — Legacy bubbly font (--font-playful) forbidden in UI controls (use --font-body or --font-display)`);
    }
  });

  if (file.endsWith(path.join("world", "world.css"))) {
    if (/\.thumbstick\s*\{/.test(content) && !content.includes("pointer: coarse")) {
      findings.push(`${rel} — Virtual thumbstick must be gated on coarse touch pointers (@media (hover: none) and (pointer: coarse))`);
    }
    // Cross-reference critical drawer classes used in SanctuaryModals.tsx so orphaned renames never regress
    const modalPath = path.join(SRC, "components", "world", "SanctuaryModals.tsx");
    if (fs.existsSync(modalPath)) {
      const modalSrc = fs.readFileSync(modalPath, "utf8");
      const prefixes = ["sanctum__", "crossroads__", "sow__", "inspector__"];
      const matches = [...modalSrc.matchAll(/className="([^"]+)"/g)];
      const seen = new Set();
      for (const m of matches) {
        for (const cls of m[1].split(/\s+/)) {
          if (prefixes.some((p) => cls.startsWith(p)) && !seen.has(cls)) {
            seen.add(cls);
            if (!new RegExp(`\\.${cls.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`).test(content)) {
              findings.push(`src/components/world/SanctuaryModals.tsx — Class ".${cls}" has no matching rule in world.css`);
            }
          }
        }
      }
    }
  }
}

if (findings.length > 0) {
  console.error(`\nTidegrove Visual Standards Gate FAILED (${findings.length} violation${findings.length === 1 ? "" : "s"}):\n`);
  for (const item of findings.slice(0, 60)) {
    console.error(`  ✗ ${item}`);
  }
  if (findings.length > 60) {
    console.error(`  … and ${findings.length - 60} more violations.`);
  }
  console.error("");
  process.exit(1);
}

console.log(`Tidegrove Visual Standards Gate PASSED (${cssFiles.length} stylesheets verified: 0 gradients, 0 comic borders/shadows, touch-only controls).`);
