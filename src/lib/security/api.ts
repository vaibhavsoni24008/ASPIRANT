import "server-only";
import { NextResponse } from "next/server";
import { AuthError, requireUser, type UserProfile } from "@/lib/security/auth";
import {
  checkRateLimit,
  getClientIp,
  type RateLimitConfig,
} from "@/lib/security/rate-limit";

export async function authenticateApiRequest(
  request: Request,
  scope: string,
  config: RateLimitConfig,
): Promise<
  | { profile: UserProfile; response?: never }
  | { profile?: never; response: NextResponse }
> {
  let profile: UserProfile;
  try {
    profile = await requireUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        response: NextResponse.json(
          { error: error.message },
          { status: error.status },
        ),
      };
    }
    return {
      response: NextResponse.json({ error: "Unauthorized." }, { status: 401 }),
    };
  }

  const userLimit = checkRateLimit(`${scope}:user:${profile.id}`, config);
  const ipLimit = checkRateLimit(
    `${scope}:ip:${getClientIp(request)}`,
    config,
  );
  const blockedLimit = !userLimit.allowed
    ? userLimit
    : !ipLimit.allowed
      ? ipLimit
      : null;
  if (blockedLimit) {
    return {
      response: NextResponse.json(
        { error: "Too many requests. Please wait a moment and try again." },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.max(1, Math.ceil((blockedLimit.resetAtMs - Date.now()) / 1000)),
            ),
          },
        },
      ),
    };
  }

  return { profile };
}
