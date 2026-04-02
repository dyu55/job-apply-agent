import fs from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { ensureDir, writeJsonFile } from "../io/fs.js";
import { type AuditArtifact, type AuditSnapshot, type RunResult } from "../types/index.js";

export async function writeAuditArtifacts(
  artifactsDir: string,
  runId: string,
  page: Page,
  snapshot: AuditSnapshot,
  resultPreview: Partial<RunResult>
): Promise<AuditArtifact[]> {
  const dir = path.join(artifactsDir, runId);
  await ensureDir(dir);
  const screenshotPath = path.join(dir, "page.png");
  const snapshotPath = path.join(dir, "snapshot.json");
  await page.screenshot({ path: screenshotPath, fullPage: true }).catch(() => {});
  await writeJsonFile(snapshotPath, { snapshot, resultPreview });
  await fs.access(snapshotPath);
  return [
    { scope: "redacted", kind: "screenshot", path: screenshotPath, label: "page" },
    { scope: "public-safe", kind: "json", path: snapshotPath, label: "snapshot" }
  ];
}
