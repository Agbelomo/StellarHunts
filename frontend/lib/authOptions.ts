// lib/authOptions.ts
import GitHubProvider from "next-auth/providers/github";
import TwitterProvider from "next-auth/providers/twitter";
import DiscordProvider from "next-auth/providers/discord";
import { validateNextAuthEnv } from "./env";

/**
 * Validate all required NextAuth environment variables at module-load time
 * (issue #1216).
 *
 * This throws immediately when any required variable is missing so a
 * misconfigured deployment fails fast with a clear error message rather than
 * silently failing at the first OAuth sign-in attempt.
 *
 * The check is skipped during Next.js build-time static analysis
 * (`NEXT_PHASE=phase-production-build`) because provider credentials are
 * runtime values that may not be available at build time.
 */
if (process.env.NEXT_PHASE !== "phase-production-build") {
  validateNextAuthEnv();
}

export const authOptions = {
  providers: [
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    }),
    TwitterProvider({
      clientId: process.env.TWITTER_CLIENT_ID!,
      clientSecret: process.env.TWITTER_CLIENT_SECRET!,
      version: "2.0", // Twitter OAuth 2.0
    }),
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID!,
      clientSecret: process.env.DISCORD_CLIENT_SECRET!,
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      // Optionally persist or associate account data here
      return true;
    },
  },
};
