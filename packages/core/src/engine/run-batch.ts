import { type JobManifest, type RunResult } from "../types/index.js";
import { loadLatestRuns } from "../io/run-state.js";
import { loadLocalConfigBundle } from "../config/load-config.js";
import { runJob, type RunJobOptions } from "./run-job.js";

export async function runBatch(
  manifests: JobManifest[],
  options: RunJobOptions = {}
): Promise<RunResult[]> {
  const results: RunResult[] = [];
  const config = await loadLocalConfigBundle(options.configDir);
  const latest = await loadLatestRuns(config.runtimeConfig.runtime.runsDir, 500);
  const seen = new Set(
    latest
      .filter((item) => item.status === "submitted")
      .map((item) => item.jobId)
  );
  for (const manifest of manifests) {
    if (seen.has(manifest.id)) {
      continue;
    }
    results.push(await runJob(manifest, options));
  }
  return results;
}
