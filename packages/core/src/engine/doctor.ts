import path from "node:path";
import { chromium } from "playwright";
import { loadLocalConfigBundle } from "../config/load-config.js";
import { fileExists } from "../io/fs.js";

export interface DoctorResult {
  configDir: string;
  checks: Array<{ name: string; ok: boolean; detail: string }>;
}

export async function runDoctor(configDir?: string): Promise<DoctorResult> {
  const bundle = await loadLocalConfigBundle(configDir);
  const checks: DoctorResult["checks"] = [];

  for (const [fileName, required] of [
    ["profile.json", true],
    ["answers.json", true],
    ["experience_matrix.json", false],
    ["authorization_policy.json", false],
    ["resume_profiles.json", true],
    ["runtime_config.json", false]
  ] as const) {
    const exists = await fileExists(path.join(bundle.configDir, fileName));
    checks.push({
      name: `config:${fileName}`,
      ok: exists || !required,
      detail: exists
        ? path.join(bundle.configDir, fileName)
        : required
          ? `missing required file ${fileName}`
          : `missing optional file ${fileName}; legacy compatibility fallback is active`
    });
  }

  const defaultResume = bundle.resumeProfiles.profiles.find(
    (profile) => profile.id === bundle.resumeProfiles.defaultResumeProfileId
  );
  checks.push({
    name: "resume:default",
    ok: Boolean(defaultResume?.resumePath && (await fileExists(defaultResume.resumePath))),
    detail: defaultResume?.resumePath || "missing default resume profile"
  });

  if (bundle.runtimeConfig.browser.mode === "cdp" && bundle.runtimeConfig.browser.cdpUrl) {
    try {
      const browser = await chromium.connectOverCDP(bundle.runtimeConfig.browser.cdpUrl);
      await browser.close();
      checks.push({
        name: "browser:cdp",
        ok: true,
        detail: bundle.runtimeConfig.browser.cdpUrl
      });
    } catch (error) {
      checks.push({
        name: "browser:cdp",
        ok: false,
        detail: String((error as Error).message || error)
      });
    }
  } else {
    checks.push({
      name: "browser:launch",
      ok: true,
      detail: "Launch mode configured"
    });
  }

  return { configDir: bundle.configDir, checks };
}
