#!/usr/bin/env node
import path from "node:path";
import process from "node:process";
import {
  loadJobManifestFile,
  loadLatestRuns,
  resolveConfigDir,
  runBatch,
  runDoctor,
  runJob
} from "@job-apply-agent/core";

async function main(): Promise<void> {
  const [command = "doctor", ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  const configDir = resolveConfigDir(args["config-dir"]);

  switch (command) {
    case "apply-one": {
      const manifestPath = required(args.manifest, "--manifest is required");
      const manifests = await loadJobManifestFile(path.resolve(manifestPath));
      const result = await runJob(manifests[0], { configDir });
      printJson(result);
      return;
    }
    case "apply-batch": {
      const manifestPath = required(args.manifest, "--manifest is required");
      const manifests = await loadJobManifestFile(path.resolve(manifestPath));
      const results = await runBatch(manifests, { configDir });
      printJson(results);
      return;
    }
    case "review": {
      const limit = Number(args.limit || 10);
      const runsDir = path.join(configDir, "runs");
      const results = await loadLatestRuns(runsDir, limit, [
        "review_required",
        "human_required",
        "failed"
      ]);
      printJson(results);
      return;
    }
    case "replay": {
      const manifestPath = required(args.manifest, "--manifest is required");
      const manifests = await loadJobManifestFile(path.resolve(manifestPath));
      const results = await runBatch(manifests, { configDir });
      printJson(
        results.map((result) => ({
          ...result,
          status:
            result.status === "submitted" ? "replay_complete" : result.status
        }))
      );
      return;
    }
    case "doctor":
    default: {
      const result = await runDoctor(configDir);
      printJson(result);
    }
  }
}

function parseArgs(argv: string[]): Record<string, string> {
  const args: Record<string, string> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) continue;
    args[token.slice(2)] = argv[index + 1] && !argv[index + 1].startsWith("--") ? argv[++index] : "true";
  }
  return args;
}

function required(value: string | undefined, message: string): string {
  if (!value) {
    throw new Error(message);
  }
  return value;
}

function printJson(value: unknown): void {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

main().catch((error) => {
  process.stderr.write(`${String((error as Error).message || error)}\n`);
  process.exitCode = 1;
});
