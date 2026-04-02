import path from "node:path";

export interface SkillCommand {
  name: string;
  description: string;
  command: string;
}

export function getOpenClawSkillCommands(rootDir: string): SkillCommand[] {
  const cli = "tsx packages/cli/src/index.ts";
  return [
    {
      name: "apply-one",
      description: "Apply one normalized job manifest",
      command: `cd ${rootDir} && ${cli} apply-one --manifest /path/to/job.json`
    },
    {
      name: "apply-batch",
      description: "Apply a batch of normalized job manifests",
      command: `cd ${rootDir} && ${cli} apply-batch --manifest /path/to/jobs.jsonl`
    },
    {
      name: "review",
      description: "Inspect latest review-required jobs",
      command: `cd ${rootDir} && ${cli} review --limit 10`
    },
    {
      name: "doctor",
      description: "Validate config and browser connectivity",
      command: `cd ${rootDir} && ${cli} doctor`
    }
  ];
}

export function defaultSkillConfigDir(): string {
  return path.join(process.env.HOME || "", ".job-apply-agent");
}
