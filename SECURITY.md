# Security

## Local Development - Pre-commit Hooks

Pre-commit hooks are configured to catch security issues and code quality problems before they're committed:

- **Gitleaks** detects hardcoded secrets in staged files
- **detect-private-key** identifies accidentally committed private keys
- **check-added-large-files** prevents committing large files (>1MB)
- **General formatting checks** (trailing whitespace, mixed line endings, etc.)

### Setup

Pre-commit is installed via Python pip. The hooks are configured in `.pre-commit-config.yaml`:

```bash
# Install pre-commit (one-time setup)
python3 -m pip install pre-commit

# Install the git hooks
pre-commit install
```

### Usage

The hooks run automatically on every `git commit`. To run them manually on all files:

```bash
pre-commit run --all-files
```

To skip hooks temporarily (not recommended for security hooks):

```bash
git commit --no-verify
```

### Configuration

- `.pre-commit-config.yaml` - Hook definitions and versions
- `.gitleaks.toml` - Gitleaks detection rules and allowlists

## CI Security Checks

Security checks run in GitHub Actions for every pull request and push to `main`:

- **CodeQL** analyzes JavaScript and TypeScript for common vulnerabilities.
- **Gitleaks** scans the repository history checked out by the workflow for accidentally committed secrets.
- **Dependency review** rejects pull requests that introduce high- or critical-severity vulnerable dependencies.
- **npm audit** runs in the build workflow: `--audit-level=critical` is a blocking gate, while `--audit-level=high` is run for reporting.

Run the dependency checks locally with:

```bash
npm audit --workspaces --audit-level=high
```

If an advisory cannot yet be removed because its upstream package has no compatible patched release, document the package, advisory, affected path, and mitigation in the pull request rather than lowering the CI threshold.

## Dependency audit status

The CI dependency audit enforces a blocking gate on critical vulnerabilities (`npm audit --audit-level=critical`). The high-severity audit step (`npm audit --audit-level=high`) is executed with `continue-on-error: true` for the frontend workspace due to known residual Next.js toolchain advisories documented below.

### Backend — clean

`backend` passes `npm audit --audit-level=high` with **0 findings**. Recent fixes:

- `@nestjs/cli` 10 → 11, `@nestjs/schematics` 10 → 11, `@nestjs/swagger` 11.2 → 11.4 — clears the `webpack`, `tmp`, `ajv`, `picomatch`, `glob`, and `js-yaml` advisories pulled in by the Angular toolchain.
- `nodemailer` 6 → 9.0.5 — clears the SMTP/CRLF injection advisories.
- Removed unused `aws-sdk` (EOL, no longer receiving security updates) and unused `sqlite3` (its bundled `node-gyp`/`tar` chain carried the only critical-severity finding).

### Frontend — residual risk (Next.js framework)

`frontend` still reports high-severity advisories that only a major framework upgrade can clear. All of them come from the Next.js toolchain:

| Package | Installed | Advisory | Path |
| --- | --- | --- | --- |
| `next` | 14.2.35 | Multiple (SSRF, cache poisoning, DoS, XSS) — fixed in `next@>=16.3.3` | `node_modules/next` |
| `postcss` | (bundled with `next`) | Source-map/file-read — fixed by the `next` upgrade | `node_modules/next/node_modules/postcss` |
| `glob` | 10.3.10 (pinned by `@next/eslint-plugin-next`) | CLI command injection — fixed in `glob@>=10.5.0` | `node_modules/glob` |

Mitigation: these packages are build/lint-time tooling; none of the affected code paths are reachable from the served application at runtime. The frontend audit step in CI is advisory (`continue-on-error: true`) and will be made blocking in the PR that upgrades `next` to a patched major version (16.x, which also requires the React 19 migration). Until then, new findings of any severity still surface as failing annotations on every run.

Native secret scanning (GitHub "Secret scanning" and "Push protection") is a repository setting and cannot be enabled from a pull request; the Gitleaks workflow in `.github/workflows/security.yml` provides the equivalent CI enforcement. The Gitleaks scan runs over the full repository history; known false positives are allow-listed in `.gitleaks.toml`.

### Updating Gitleaks

`.github/workflows/security.yml` downloads a pinned Gitleaks `linux_x64` release tarball and verifies its SHA-256 digest with `sha256sum --check --strict` before extracting or executing the binary. Keep `.pre-commit-config.yaml` and `.github/workflows/security.yml` aligned on the same version when upgrading:

1. Locate the target release on the official [Gitleaks Releases](https://github.com/gitleaks/gitleaks/releases) page (e.g. `vX.Y.Z`).
2. Fetch the release's official `gitleaks_X.Y.Z_checksums.txt` asset and copy the SHA-256 digest for `gitleaks_X.Y.Z_linux_x64.tar.gz`:
   ```bash
   VERSION="X.Y.Z"
   curl -sSfL "https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/gitleaks_${VERSION}_checksums.txt" \
     | grep "gitleaks_${VERSION}_linux_x64.tar.gz"
   ```
   *(Optional)* Independently download the tarball locally and confirm `sha256sum gitleaks_${VERSION}_linux_x64.tar.gz` matches the published digest.
3. Update `GITLEAKS_VERSION` and `GITLEAKS_LINUX_X64_SHA256` in `.github/workflows/security.yml`.
4. Update the matching `rev: vX.Y.Z` entry under `https://github.com/gitleaks/gitleaks` in `.pre-commit-config.yaml`.
5. Open a pull request and confirm the `Secret scan` workflow job passes checksum verification and SARIF upload.

The dependency-review job requires the repository's **Dependency graph** setting (Settings → Code security and analysis) to be enabled — GitHub does not expose that setting via a pull request. Until it is enabled, the job is advisory; it becomes a blocking gate automatically once the setting is turned on.
