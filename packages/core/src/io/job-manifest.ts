import fs from "node:fs/promises";
import { type JobManifest } from "../types/index.js";

function normalizeManifest(record: JobManifest): JobManifest {
  return {
    ...record,
    sourcePlatform: String(record.sourcePlatform || "generic").toLowerCase(),
    applicationPlatform: record.applicationPlatform
      ? String(record.applicationPlatform).toLowerCase()
      : undefined,
    countryCode: String(record.countryCode || "").toUpperCase()
  };
}

export async function loadJobManifestFile(filePath: string): Promise<JobManifest[]> {
  const raw = await fs.readFile(filePath, "utf8");
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[")) {
    const parsed = JSON.parse(trimmed) as JobManifest[];
    return parsed.map(normalizeManifest);
  }

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as JobManifest;
      return [normalizeManifest(parsed)];
    } catch {
      // Fall through to JSONL parsing.
    }
  }

  return trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => normalizeManifest(JSON.parse(line) as JobManifest));
}
