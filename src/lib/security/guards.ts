export class AuthError extends Error {
  constructor(
    public readonly status: 401 | 403 | 503,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

/**
 * Pure policy check for AI features (safe to unit test outside Next.js runtime).
 */
export function assertAdultForAi(params: {
  profile: { isAdultConfirmed: boolean } | null;
  aiEnabled: boolean;
}) {
  if (!params.profile) {
    throw new AuthError(401, "Please log in to use this feature.");
  }
  if (!params.aiEnabled) {
    throw new AuthError(503, "AI features are currently disabled.");
  }
  if (!params.profile.isAdultConfirmed) {
    throw new AuthError(
      403,
      "AI features in this prototype are restricted to users who confirm they are 18+.",
    );
  }
}
