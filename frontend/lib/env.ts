/**
 * Frontend environment validation — NextAuth secrets and providers (issue #1216).
 *
 * Validates that every environment variable required by NextAuth is present
 * and non-empty at module-load time.  Calling `validateNextAuthEnv()` early
 * in the application lifecycle (e.g. from `lib/authOptions.ts`) makes
 * mis-configurations fail loudly at startup instead of silently at the first
 * sign-in attempt, which is the runtime failure mode described in the issue.
 *
 * Required variables and their purposes:
 *
 * | Variable                | Purpose                                      |
 * |-------------------------|----------------------------------------------|
 * | NEXTAUTH_SECRET         | Signs/encrypts the NextAuth session JWT      |
 * | NEXTAUTH_URL            | Canonical URL used in OAuth redirect URIs    |
 * | GITHUB_CLIENT_ID        | GitHub OAuth app client ID                   |
 * | GITHUB_CLIENT_SECRET    | GitHub OAuth app client secret               |
 * | TWITTER_CLIENT_ID       | Twitter OAuth 2.0 client ID                  |
 * | TWITTER_CLIENT_SECRET   | Twitter OAuth 2.0 client secret              |
 * | DISCORD_CLIENT_ID       | Discord OAuth app client ID                  |
 * | DISCORD_CLIENT_SECRET   | Discord OAuth app client secret              |
 */

/** All environment variables required by NextAuth. */
export const NEXTAUTH_REQUIRED_VARS = [
  'NEXTAUTH_SECRET',
  'NEXTAUTH_URL',
  'GITHUB_CLIENT_ID',
  'GITHUB_CLIENT_SECRET',
  'TWITTER_CLIENT_ID',
  'TWITTER_CLIENT_SECRET',
  'DISCORD_CLIENT_ID',
  'DISCORD_CLIENT_SECRET',
] as const;

export type NextAuthEnvVar = (typeof NEXTAUTH_REQUIRED_VARS)[number];

/**
 * Validates all required NextAuth environment variables.
 *
 * Throws an `Error` listing every missing variable so a misconfigured
 * deployment fails at startup with an actionable message rather than at the
 * first OAuth sign-in attempt.
 *
 * @throws {Error} When one or more required variables are absent or empty.
 */
export function validateNextAuthEnv(): void {
  const missing: string[] = NEXTAUTH_REQUIRED_VARS.filter(
    (key) => !process.env[key]?.trim(),
  );

  if (missing.length > 0) {
    throw new Error(
      `[NextAuth] Missing required environment variables:\n` +
        missing.map((k) => `  - ${k}`).join('\n') +
        `\n\nSet these variables in your .env.local file (development) or in ` +
        `your hosting platform's environment configuration (production).\n` +
        `See frontend/README.md for the full list of required variables.`,
    );
  }
}

/**
 * Returns the validated value of a single NextAuth environment variable.
 *
 * Unlike direct `process.env` access, this function guarantees the value is
 * a non-empty string — the validation step above ensures that.
 */
export function getNextAuthEnv(key: NextAuthEnvVar): string {
  const value = process.env[key];
  if (!value?.trim()) {
    throw new Error(
      `[NextAuth] Environment variable "${key}" is required but was not set. ` +
        `Run validateNextAuthEnv() at startup to catch all missing variables at once.`,
    );
  }
  return value;
}
