# Job Apply Agent OSS

Skill-first, open-source job apply agent built with TypeScript + Playwright. The project is designed to work both:

- as a standalone CLI
- as an OpenClaw skill wrapper

The public repo only ships templates, examples, fixtures, and engine code. Real profile, answer, and resume data live outside the repo in a local config directory.

## Repo shape

- `packages/core` — browser engine, adapters, answer engine, submit guard, audit logging
- `packages/cli` — `apply-one`, `apply-batch`, `review`, `replay`, `doctor`
- `packages/skill-openclaw` — OpenClaw skill wrapper and docs
- `templates` — local config templates
- `examples` — sample job manifests

## Local config

Default config root:

```bash
~/.job-apply-agent
```

Override with:

```bash
JOB_APPLY_AGENT_CONFIG_DIR=/path/to/config
```

Required local files:

- `profile.json`
- `answers.json`
- `experience_matrix.json`
- `authorization_policy.json`
- `resume_profiles.json`
- `runtime_config.json`

Start from the templates in [`templates`](/Users/donglingyu/.openclaw/workspace/job_apply/templates).

## Quick start

```bash
cd /Users/donglingyu/.openclaw/workspace/job_apply
npm install
npm run doctor -- --config-dir ~/.job-apply-agent
npm run apply-one -- --manifest examples/job.sample.json
```

Batch mode:

```bash
npm run apply-batch -- --manifest examples/jobs.sample.jsonl
```

Review latest human-required runs:

```bash
npm run review -- --limit 10
```

## Supported adapters in v1

- LinkedIn Easy Apply
- Workday
- Generic fallback for unsupported pages

Supporting route components:

- LinkedIn router
  - easy apply
  - external apply
  - closed
  - already applied

## Hard-stop cases

The engine must stop and return `human_required` when it encounters:

- CAPTCHA
- MFA / one-time code / passcode prompts
- email verification or SMS verification walls
- unrecoverable browser state after bounded recovery
- unverifiable final submit surface

## Notes

The public repo is intentionally kept clean:

- no personal profile data
- no local answers or authorization files
- no screenshots or raw debug artifacts
- no duplicated OpenClaw-specific logic inside the core engine

The supported entrypoints are the CLI and the OpenClaw skill wrapper.
