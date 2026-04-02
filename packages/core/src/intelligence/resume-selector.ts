import { type JobManifest, type ResumeProfile, type ResumeProfilesConfig } from "../types/index.js";

function includesAny(haystack: string, needles: string[]): boolean {
  return needles.some((needle) => haystack.includes(needle.toLowerCase()));
}

export function selectResumeProfile(
  manifest: JobManifest,
  resumeProfiles: ResumeProfilesConfig
): ResumeProfile {
  const title = (manifest.title || "").toLowerCase();
  const company = (manifest.company || "").toLowerCase();
  const location = (manifest.location || "").toLowerCase();
  const countryCode = String(manifest.countryCode || "").toUpperCase();
  const url = (manifest.applyUrl || manifest.jobUrl).toLowerCase();
  const source = String(manifest.sourcePlatform).toLowerCase();

  const scored = resumeProfiles.profiles
    .map((profile) => {
      const rules = profile.matchRules;
      let score = 0;
      if (includesAny(title, rules.titleIncludes)) score += 4;
      if (includesAny(company, rules.companyIncludes)) score += 2;
      if (includesAny(location, rules.locationIncludes)) score += 2;
      if (
        rules.countryCodes.length &&
        rules.countryCodes.map((item) => item.toUpperCase()).includes(countryCode)
      ) {
        score += 5;
      }
      if (includesAny(url, rules.urlIncludes)) score += 2;
      if (
        rules.sourcePlatforms.length &&
        rules.sourcePlatforms.map((item) => item.toLowerCase()).includes(source)
      ) {
        score += 2;
      }
      return { profile, score };
    })
    .sort((left, right) => right.score - left.score);

  const best = scored.find((entry) => entry.score > 0)?.profile;
  return (
    best ||
    resumeProfiles.profiles.find((profile) => profile.id === resumeProfiles.defaultResumeProfileId) ||
    resumeProfiles.profiles[0]
  );
}
