# Documentation

- [Türkçe Kurulum Rehberi](tr/kurulum.md) — Gereksinimler, `install.mjs` seçenekleri, CLI kurulumu/kimlik doğrulaması ve doğrulama.

- [Getting Started](getting-started.md) — Requirements, installation options, CLI auth setup, `--check`, and first run walkthrough.
- [How It Works](how-it-works.md) — Architecture, sequence diagram, prompt delivery, Windows shim unwrapping, watchdog, git summary, and leak scanner.
- [Runner Reference](runner-reference.md) — Complete `agent-run.mjs` CLI flags, outcomes, exit codes, stdout format, artifacts, and `status.json` schema.
- [CLI Matrix](cli-matrix.md) — Side-by-side comparison of all 7 supported CLIs (binaries, delivery, modes, models, continue, auth, and quirks).
- [Workflows](workflows.md) — Prompt templates, `--continue` fix rounds, second opinions, parallel runs, diff review, and concrete examples.
- [Security](security.md) — Mode risk levels, secret handling, leak scanner coverage and limits, untrusted output, and `.agent-runs/` exclusions.
- [Troubleshooting](troubleshooting.md) — Symptom-to-fix table for runner outcomes, Windows `.cmd`/PATH issues, auth errors, and empty responses.
- [Adding a CLI](adding-a-cli.md) — Adapter contract, annotated example, `SKILL.md` conventions, testing with `fake-cli.mjs`, and checklist.
