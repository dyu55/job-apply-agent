# Job Apply Agent

Use this skill to run the open-source job apply agent from OpenClaw.

## What it does

- apply one normalized job manifest
- apply a manifest batch
- inspect latest review-required runs
- run a doctor/config check

## Local config

Default local config root:

```bash
~/.job-apply-agent
```

Required files:

- `profile.json`
- `answers.json`
- `experience_matrix.json`
- `authorization_policy.json`
- `resume_profiles.json`
- `runtime_config.json`

Start from the templates in:

`/Users/donglingyu/.openclaw/workspace/job_apply/templates`

## Commands

Apply one:

```bash
cd /Users/donglingyu/.openclaw/workspace/job_apply
tsx packages/cli/src/index.ts apply-one --manifest /path/to/job.json
```

Apply batch:

```bash
cd /Users/donglingyu/.openclaw/workspace/job_apply
tsx packages/cli/src/index.ts apply-batch --manifest /path/to/jobs.jsonl
```

Review latest runs:

```bash
cd /Users/donglingyu/.openclaw/workspace/job_apply
tsx packages/cli/src/index.ts review --limit 10
```

Doctor:

```bash
cd /Users/donglingyu/.openclaw/workspace/job_apply
tsx packages/cli/src/index.ts doctor
```

## Supported platforms

- LinkedIn Easy Apply
- Workday
- Generic fallback review handoff

## Hard-stop cases

The engine stops and returns `human_required` when it sees:

- CAPTCHA
- MFA / one-time code
- email verification or SMS verification
- unrecoverable page state
- unverifiable submit surface

## Optional agent assistance

LLM/agent assistance is optional. Core autofill and submit logic work without it.
