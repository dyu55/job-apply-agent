import path from "node:path";
import { appendJsonLine, fileExists, readJsonLines, writeJsonFile } from "./fs.js";
import { type JobManifest, type RunResult } from "../types/index.js";

export interface QueueStateRecord {
  jobId: string;
  url: string;
  lastStatus: RunResult["status"];
  updatedAt: string;
}

export async function appendRunResult(runsDir: string, result: RunResult): Promise<void> {
  await appendJsonLine(path.join(runsDir, "runs.jsonl"), result);
}

export async function updateQueueState(
  runsDir: string,
  manifest: JobManifest,
  result: RunResult
): Promise<void> {
  const queuePath = path.join(runsDir, "queue-state.json");
  const state = (await fileExists(queuePath))
    ? ((await import("./fs.js")).readJsonFile<QueueStateRecord[]>(queuePath))
    : Promise.resolve([]);
  const records = await state;
  const next = records.filter((item) => item.jobId !== manifest.id);
  next.push({
    jobId: manifest.id,
    url: manifest.applyUrl || manifest.jobUrl,
    lastStatus: result.status,
    updatedAt: result.finishedAt
  });
  await writeJsonFile(queuePath, next);
}

export async function loadLatestRuns(
  runsDir: string,
  limit: number,
  statuses?: RunResult["status"][]
): Promise<RunResult[]> {
  const all = await readJsonLines<RunResult>(path.join(runsDir, "runs.jsonl"));
  const filtered = statuses?.length
    ? all.filter((item) => statuses.includes(item.status))
    : all;
  return filtered.slice(-limit).reverse();
}
