import { NextResponse } from "next/server";
import { isAiEnabled, isMockMode } from "@/lib/env";
import { getCurrentUserProfile } from "@/lib/security/auth";

export async function GET() {
  const user = await getCurrentUserProfile();
  return NextResponse.json({
    user,
    mockMode: isMockMode(),
    aiEnabled: isAiEnabled(),
  });
}
