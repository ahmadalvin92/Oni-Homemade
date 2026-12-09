import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth-server";

export async function GET() {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({ user: auth.user });
}
