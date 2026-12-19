/**
 * Unit tests for the NextAuth environment variable validation (issue #1216).
 *
 * Verifies that `validateNextAuthEnv()` correctly detects missing variables
 * and that `getNextAuthEnv()` returns values when present.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { validateNextAuthEnv, getNextAuthEnv, NEXTAUTH_REQUIRED_VARS } from "../lib/env";

/** Save and restore `process.env` around each test so mutations don't leak. */
function withEnv(vars, fn) {
  const original = {};
  for (const key of Object.keys(vars)) {
    original[key] = process.env[key];
    if (vars[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = vars[key];
    }
  }
  try {
    return fn();
  } finally {
    for (const key of Object.keys(original)) {
      if (original[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = original[key];
      }
    }
  }
}

/** Returns an object with all required NextAuth vars set to non-empty values. */
function allVarsSet() {
  return Object.fromEntries(
    NEXTAUTH_REQUIRED_VARS.map((k) => [k, `test-value-for-${k}`]),
  );
}

describe("validateNextAuthEnv (issue #1216)", () => {
  it("does not throw when all required variables are set", () => {
    withEnv(allVarsSet(), () => {
      expect(() => validateNextAuthEnv()).not.toThrow();
    });
  });

  it("throws when NEXTAUTH_SECRET is missing", () => {
    withEnv({ ...allVarsSet(), NEXTAUTH_SECRET: undefined }, () => {
      expect(() => validateNextAuthEnv()).toThrow(/NEXTAUTH_SECRET/);
    });
  });

  it("throws when NEXTAUTH_URL is missing", () => {
    withEnv({ ...allVarsSet(), NEXTAUTH_URL: undefined }, () => {
      expect(() => validateNextAuthEnv()).toThrow(/NEXTAUTH_URL/);
    });
  });

  it("throws when GITHUB_CLIENT_ID is missing", () => {
    withEnv({ ...allVarsSet(), GITHUB_CLIENT_ID: undefined }, () => {
      expect(() => validateNextAuthEnv()).toThrow(/GITHUB_CLIENT_ID/);
    });
  });

  it("throws when GITHUB_CLIENT_SECRET is missing", () => {
    withEnv({ ...allVarsSet(), GITHUB_CLIENT_SECRET: undefined }, () => {
      expect(() => validateNextAuthEnv()).toThrow(/GITHUB_CLIENT_SECRET/);
    });
  });

  it("throws when TWITTER_CLIENT_ID is missing", () => {
    withEnv({ ...allVarsSet(), TWITTER_CLIENT_ID: undefined }, () => {
      expect(() => validateNextAuthEnv()).toThrow(/TWITTER_CLIENT_ID/);
    });
  });

  it("throws when TWITTER_CLIENT_SECRET is missing", () => {
    withEnv({ ...allVarsSet(), TWITTER_CLIENT_SECRET: undefined }, () => {
      expect(() => validateNextAuthEnv()).toThrow(/TWITTER_CLIENT_SECRET/);
    });
  });

  it("throws when DISCORD_CLIENT_ID is missing", () => {
    withEnv({ ...allVarsSet(), DISCORD_CLIENT_ID: undefined }, () => {
      expect(() => validateNextAuthEnv()).toThrow(/DISCORD_CLIENT_ID/);
    });
  });

  it("throws when DISCORD_CLIENT_SECRET is missing", () => {
    withEnv({ ...allVarsSet(), DISCORD_CLIENT_SECRET: undefined }, () => {
      expect(() => validateNextAuthEnv()).toThrow(/DISCORD_CLIENT_SECRET/);
    });
  });

  it("lists all missing variables in a single error when multiple are absent", () => {
    withEnv(
      {
        ...allVarsSet(),
        NEXTAUTH_SECRET: undefined,
        GITHUB_CLIENT_ID: undefined,
        DISCORD_CLIENT_SECRET: undefined,
      },
      () => {
        let error;
        try {
          validateNextAuthEnv();
        } catch (err) {
          error = err;
        }
        expect(error).toBeDefined();
        expect(error.message).toMatch(/NEXTAUTH_SECRET/);
        expect(error.message).toMatch(/GITHUB_CLIENT_ID/);
        expect(error.message).toMatch(/DISCORD_CLIENT_SECRET/);
      },
    );
  });

  it("treats an empty string as missing", () => {
    withEnv({ ...allVarsSet(), NEXTAUTH_SECRET: "" }, () => {
      expect(() => validateNextAuthEnv()).toThrow(/NEXTAUTH_SECRET/);
    });
  });

  it("treats a whitespace-only string as missing", () => {
    withEnv({ ...allVarsSet(), NEXTAUTH_SECRET: "   " }, () => {
      expect(() => validateNextAuthEnv()).toThrow(/NEXTAUTH_SECRET/);
    });
  });

  it("throws when ALL required variables are missing", () => {
    const allMissing = Object.fromEntries(
      NEXTAUTH_REQUIRED_VARS.map((k) => [k, undefined]),
    );
    withEnv(allMissing, () => {
      let error;
      try {
        validateNextAuthEnv();
      } catch (err) {
        error = err;
      }
      expect(error).toBeDefined();
      for (const key of NEXTAUTH_REQUIRED_VARS) {
        expect(error.message).toMatch(new RegExp(key));
      }
    });
  });
});

describe("getNextAuthEnv (issue #1216)", () => {
  it("returns the value when the variable is set", () => {
    withEnv({ NEXTAUTH_SECRET: "my-secret" }, () => {
      expect(getNextAuthEnv("NEXTAUTH_SECRET")).toBe("my-secret");
    });
  });

  it("throws when the requested variable is not set", () => {
    withEnv({ NEXTAUTH_SECRET: undefined }, () => {
      expect(() => getNextAuthEnv("NEXTAUTH_SECRET")).toThrow(/NEXTAUTH_SECRET/);
    });
  });

  it("throws when the requested variable is an empty string", () => {
    withEnv({ GITHUB_CLIENT_ID: "" }, () => {
      expect(() => getNextAuthEnv("GITHUB_CLIENT_ID")).toThrow(
        /GITHUB_CLIENT_ID/,
      );
    });
  });
});
