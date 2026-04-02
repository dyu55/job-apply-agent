import { describe, expect, it } from "vitest";
import path from "node:path";
import {
  buildSubmitDecision,
  classifyField,
  loadJobManifestFile,
  routeLinkedInListing,
  resolveAdapter,
  resolveAnswer,
  scoreOptionMatch,
  selectResumeProfile
} from "@job-apply-agent/core";
import type {
  AdapterContext,
  JobManifest,
  ResumeProfilesConfig
} from "@job-apply-agent/core";

const manifest: JobManifest = {
  id: "job-1",
  sourcePlatform: "linkedin",
  applicationPlatform: "linkedin",
  jobUrl: "https://www.linkedin.com/jobs/view/123",
  title: "Senior Java Backend Engineer",
  company: "Example Corp",
  location: "Toronto, ON",
  countryCode: "CA",
  metadata: {}
};

const resumeProfiles: ResumeProfilesConfig = {
  defaultResumeProfileId: "default",
  profiles: [
    {
      id: "default",
      label: "Default",
      resumePath: "/tmp/default.pdf",
      matchRules: {
        titleIncludes: [],
        companyIncludes: [],
        locationIncludes: [],
        countryCodes: [],
        urlIncludes: [],
        sourcePlatforms: []
      }
    },
    {
      id: "java",
      label: "Java",
      resumePath: "/tmp/java.pdf",
      matchRules: {
        titleIncludes: ["java", "backend"],
        companyIncludes: [],
        locationIncludes: [],
        countryCodes: ["CA"],
        urlIncludes: [],
        sourcePlatforms: []
      }
    }
  ]
};

const ctx: AdapterContext = {
  manifest,
  config: {
    configDir: "/tmp/config",
    profile: {
      person: {
        firstName: "Dongling",
        lastName: "Yu",
        preferredName: "DL",
        email: "hello@example.com",
        phone: "1234567890"
      },
      address: {
        city: "Toronto",
        state: "ON",
        country: "Canada",
        postalCode: "M1M1M1"
      },
      links: {
        linkedin: "https://linkedin.com/in/example",
        github: "https://github.com/example",
        portfolio: "https://portfolio.example.com",
        website: ""
      },
      education: [],
      employment: []
    },
    answers: {
      booleanAnswers: {},
      shortTextAnswers: {
        desired_salary: "100000",
        expected_start_date: "2026-05-01",
        linkedin_url: "https://linkedin.com/in/example",
        github_url: "https://github.com/example",
        portfolio_url: "https://portfolio.example.com"
      },
      longTextAnswers: {
        why_this_company_long: "Because the mission fits my background.",
        why_this_role_long: "Because the stack matches my experience.",
        additional_information: "Additional info"
      },
      siteSpecific: {
        linkedin: {
          source: "LinkedIn"
        },
        workday: {
          source: "Company Website"
        }
      }
    },
    experienceMatrix: {
      years_total_professional: 3,
      years_by_skill: {
        java: 4,
        react: 1
      },
      years_by_domain: {
        backend: 3
      },
      management_years: 0,
      last_used_by_skill: {
        java: "2026"
      },
      capability_flags: {
        aws_production: true
      }
    },
    authorizationPolicy: {
      countries: {
        CA: {
          authorizedToWork: true,
          requiresSponsorshipNow: false,
          requiresSponsorshipFuture: false,
          citizenshipStatus: "Canadian Work Permit",
          permanentResident: false
        }
      }
    },
    resumeProfiles,
    runtimeConfig: {
      browser: { mode: "launch" },
      runtime: {
        submitMode: "auto-submit",
        navigationTimeoutMs: 30000,
        actionTimeoutMs: 15000,
        postSubmitDelayMs: 4000,
        maxRecoveryAttempts: 2,
        artifactPolicy: "on-error-or-submit",
        runsDir: "/tmp/runs",
        artifactsDir: "/tmp/artifacts",
        humanMemoryPath: "/tmp/memory.jsonl"
      },
      optionalAgentAssist: {
        enabled: false
      }
    }
  },
  selectedResumeProfile: resumeProfiles.profiles[0],
  fieldDecisions: [],
  notes: []
};

describe("field classifier", () => {
  it("classifies authorization", () => {
    expect(classifyField("Are you legally authorized to work in Canada?").semantic).toBe("work_authorization");
  });

  it("classifies sponsorship future", () => {
    expect(classifyField("Will you require sponsorship in the future?").semantic).toBe("requires_sponsorship");
  });

  it("classifies years of experience", () => {
    const field = classifyField("How many years of Java experience do you have?");
    expect(field.semantic).toBe("years_experience_skill");
    expect(field.skillKey).toBe("java");
  });
});

describe("answer engine", () => {
  it("resolves authorization from policy", () => {
    const answer = resolveAnswer(classifyField("Are you legally authorized to work in Canada?"), ctx);
    expect(answer?.value).toBe("Yes");
    expect(answer?.source).toBe("authorization_policy");
  });

  it("resolves experience from matrix", () => {
    const answer = resolveAnswer(classifyField("How many years of Java experience do you have?"), ctx);
    expect(answer?.value).toBe("4");
  });
});

describe("resume selector", () => {
  it("picks matching resume profile", () => {
    expect(selectResumeProfile(manifest, resumeProfiles).id).toBe("java");
  });

  it("prefers country-specific resume profile when country code matches", () => {
    const usProfiles: ResumeProfilesConfig = {
      defaultResumeProfileId: "ca-default",
      profiles: [
        {
          id: "us-default",
          label: "US resume",
          resumePath: "/tmp/us.pdf",
          matchRules: {
            titleIncludes: ["java"],
            companyIncludes: [],
            locationIncludes: [],
            countryCodes: ["US"],
            urlIncludes: [],
            sourcePlatforms: []
          }
        },
        {
          id: "ca-default",
          label: "CA resume",
          resumePath: "/tmp/ca.pdf",
          matchRules: {
            titleIncludes: ["java"],
            companyIncludes: [],
            locationIncludes: [],
            countryCodes: ["CA"],
            urlIncludes: [],
            sourcePlatforms: []
          }
        }
      ]
    };
    expect(
      selectResumeProfile(
        {
          ...manifest,
          countryCode: "US",
          location: "New York, NY"
        },
        usProfiles
      ).id
    ).toBe("us-default");
  });
});

describe("manifest loader", () => {
  it("loads json manifest", async () => {
    const file = path.join("/Users/donglingyu/.openclaw/workspace/job_apply/examples", "job.sample.json");
    const manifests = await loadJobManifestFile(file);
    expect(manifests).toHaveLength(1);
    expect(manifests[0].countryCode).toBe("CA");
  });
});

describe("dropdown scoring", () => {
  it("scores exact matches highest", () => {
    expect(scoreOptionMatch("Yes", "Yes")).toBeGreaterThan(scoreOptionMatch("No", "Yes"));
  });
});

describe("submit guard", () => {
  it("allows ready stage with no failures", () => {
    const decision = buildSubmitDecision(
      ctx,
      {
        stage: "review",
        notes: [],
        fingerprint: {
          confidence: 1,
          urlPatternMatched: true,
          selectorPatternMatched: true,
          stageMarkerMatched: true,
          submitPatternMatched: true
        }
      },
      false,
      []
    );
    expect(decision.allowed).toBe(true);
  });

  it("blocks verification walls", () => {
    const decision = buildSubmitDecision(
      ctx,
      {
        stage: "verification_barrier",
        notes: [],
        fingerprint: {
          confidence: 1,
          urlPatternMatched: true,
          selectorPatternMatched: true,
          stageMarkerMatched: true,
          submitPatternMatched: false
        }
      },
      true,
      []
    );
    expect(decision.allowed).toBe(false);
  });
});

describe("adapter registry", () => {
  it("resolves linkedin", () => {
    expect(resolveAdapter("https://www.linkedin.com/jobs/view/123", "linkedin").id).toBe("linkedin_easy_apply");
  });

  it("resolves workday", () => {
    expect(resolveAdapter("https://example.myworkdayjobs.com/en-US/job/123", "workday").id).toBe("workday");
  });

  it("falls back to generic", () => {
    expect(resolveAdapter("https://company.example.com/apply/123", "generic").id).toBe("generic_fallback");
  });
});

describe("linkedin router", () => {
  it("classifies closed listings from page content", async () => {
    const fakePage = {
      url() {
        return "https://www.linkedin.com/jobs/view/123";
      },
      locator() {
        return {
          innerText: async () => "This job is no longer accepting applications",
          count: async () => 0
        };
      }
    } as any;
    const route = await routeLinkedInListing(fakePage, {
      submitMode: "auto",
      allowExternalRedirect: false,
      maxSteps: 5
    });
    expect(route.routeOutcome).toBe("closed");
  });
});
