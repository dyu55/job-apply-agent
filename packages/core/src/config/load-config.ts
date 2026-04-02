import path from "node:path";
import {
  type AnswersConfig,
  type AuthorizationPolicy,
  type ExperienceMatrix,
  type LocalConfigBundle,
  type ProfileConfig,
  type ResumeProfilesConfig,
  type RuntimeConfig
} from "../types/index.js";
import { expandHome, fileExists, readJsonFile } from "../io/fs.js";

const DEFAULT_CONFIG_DIR = path.join(process.env.HOME || "", ".job-apply-agent");

export function resolveConfigDir(configDir?: string): string {
  return expandHome(
    configDir || process.env.JOB_APPLY_AGENT_CONFIG_DIR || DEFAULT_CONFIG_DIR
  );
}

export async function loadLocalConfigBundle(configDir?: string): Promise<LocalConfigBundle> {
  const root = resolveConfigDir(configDir);
  const effectiveRoot = await pickEffectiveRoot(root);
  const profile = await readJsonFile<ProfileConfig>(path.join(effectiveRoot, "profile.json"));
  const answers = await readJsonFile<AnswersConfig>(path.join(effectiveRoot, "answers.json"));
  const experienceMatrix = await loadExperienceMatrix(effectiveRoot);
  const authorizationPolicy = await loadAuthorizationPolicy(effectiveRoot, profile, answers);
  const resumeProfiles = await loadResumeProfiles(effectiveRoot);
  const runtimeConfig = await loadRuntimeConfig(effectiveRoot, profile);

  runtimeConfig.runtime.runsDir = expandHome(runtimeConfig.runtime.runsDir);
  runtimeConfig.runtime.artifactsDir = expandHome(runtimeConfig.runtime.artifactsDir);
  runtimeConfig.runtime.humanMemoryPath = expandHome(
    runtimeConfig.runtime.humanMemoryPath
  );

  return {
    configDir: effectiveRoot,
    profile,
    answers,
    experienceMatrix,
    authorizationPolicy,
    resumeProfiles,
    runtimeConfig
  };
}

async function pickEffectiveRoot(preferredRoot: string): Promise<string> {
  if (await fileExists(path.join(preferredRoot, "profile.json"))) {
    return preferredRoot;
  }

  const cwd = process.cwd();
  if (await fileExists(path.join(cwd, "profile.json"))) {
    return cwd;
  }

  return preferredRoot;
}

async function loadExperienceMatrix(root: string): Promise<ExperienceMatrix> {
  const nextPath = path.join(root, "experience_matrix.json");
  if (await fileExists(nextPath)) {
    return readJsonFile<ExperienceMatrix>(nextPath);
  }

  return {
    years_by_skill: {
      java: 0,
      spring: 0,
      spring_boot: 0,
      javascript: 0,
      typescript: 0,
      react: 0,
      node: 0,
      aws: 0,
      docker: 0,
      sql: 0
    },
    years_by_domain: {
      backend: 0,
      frontend: 0,
      fullstack: 0
    },
    years_total_professional: 0,
    management_years: 0,
    last_used_by_skill: {},
    capability_flags: {}
  };
}

async function loadAuthorizationPolicy(
  root: string,
  profile: ProfileConfig,
  answers: AnswersConfig
): Promise<AuthorizationPolicy> {
  const nextPath = path.join(root, "authorization_policy.json");
  if (await fileExists(nextPath)) {
    return readJsonFile<AuthorizationPolicy>(nextPath);
  }

  const rawProfile = profile as ProfileConfig & {
    workAuth?: {
      canWorkInCanada?: string;
      canWorkInUS?: string;
      requiresSponsorshipNow?: string;
      requiresSponsorshipFuture?: string;
      citizenshipOrStatus?: string;
    };
  };

  const bool = (value?: string): boolean => String(value || "").toLowerCase() === "yes";

  return {
    countries: {
      CA: {
        authorizedToWork: bool(rawProfile.workAuth?.canWorkInCanada),
        requiresSponsorshipNow: bool(rawProfile.workAuth?.requiresSponsorshipNow),
        requiresSponsorshipFuture: bool(rawProfile.workAuth?.requiresSponsorshipFuture),
        citizenshipStatus: rawProfile.workAuth?.citizenshipOrStatus || "",
        permanentResident: /permanent resident/i.test(rawProfile.workAuth?.citizenshipOrStatus || "")
      },
      US: {
        authorizedToWork: bool(rawProfile.workAuth?.canWorkInUS),
        requiresSponsorshipNow:
          bool((answers as any).byCountry?.US?.workAuth?.needSponsorshipNow) ||
          bool(rawProfile.workAuth?.requiresSponsorshipNow),
        requiresSponsorshipFuture:
          bool((answers as any).byCountry?.US?.workAuth?.needSponsorshipFuture) ||
          bool(rawProfile.workAuth?.requiresSponsorshipFuture),
        citizenshipStatus: rawProfile.workAuth?.citizenshipOrStatus || "",
        permanentResident: /permanent resident/i.test(rawProfile.workAuth?.citizenshipOrStatus || "")
      }
    }
  };
}

async function loadResumeProfiles(root: string): Promise<ResumeProfilesConfig> {
  const data = await readJsonFile<any>(path.join(root, "resume_profiles.json"));
  if (data.defaultResumeProfileId) {
    return data as ResumeProfilesConfig;
  }
  const profiles = (data.profiles || []).map((profile: any) => ({
    ...profile,
    matchRules: {
      titleIncludes: profile.matchRules?.titleIncludes || [],
      companyIncludes: profile.matchRules?.companyIncludes || [],
      locationIncludes: profile.matchRules?.locationIncludes || [],
      countryCodes: profile.matchRules?.countryCodes || [],
      urlIncludes: profile.matchRules?.urlIncludes || [],
      sourcePlatforms: profile.matchRules?.sourcePlatforms || []
    }
  }));
  const defaultProfile =
    profiles.find((profile: any) => profile.id === data.defaultResume) ||
    profiles.find((profile: any) => profile.resumePath === data.defaultResume) ||
    profiles[0];
  return {
    defaultResumeProfileId: defaultProfile?.id || "default",
    profiles
  };
}

async function loadRuntimeConfig(root: string, profile: ProfileConfig): Promise<RuntimeConfig> {
  const nextPath = path.join(root, "runtime_config.json");
  if (await fileExists(nextPath)) {
    return readJsonFile<RuntimeConfig>(nextPath);
  }

  const legacy = await readJsonFile<any>(path.join(root, "config.json"));
  return {
    browser: {
      mode: legacy.browser?.cdpUrl ? "cdp" : "launch",
      cdpUrl: legacy.browser?.cdpUrl,
      launchOptions: {
        headless: false
      }
    },
    runtime: {
      submitMode: legacy.defaults?.mode === "submit" ? "auto-submit" : "review",
      navigationTimeoutMs: legacy.defaults?.navigationTimeoutMs ?? 30000,
      actionTimeoutMs: 15000,
      postSubmitDelayMs: legacy.defaults?.postSubmitDelayMs ?? 4000,
      maxRecoveryAttempts: 2,
      artifactPolicy: "on-error-or-submit",
      runsDir: path.join(root, "runs"),
      artifactsDir: path.join(root, "artifacts"),
      humanMemoryPath: path.join(root, "human-confirmed-memory.jsonl")
    },
    optionalAgentAssist: {
      enabled: false,
      gatewayUrl: "http://127.0.0.1:18789",
      authToken: "",
      model: "openai-codex/gpt-5.4"
    }
  };
}
