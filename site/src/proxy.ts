import { NextResponse, type NextRequest } from "next/server";
import { twins } from "@/content/agentside";

export function proxy(request: NextRequest) {
  return twins.handle(request, async () => NextResponse.next());
}

export const config = {
  matcher: ["/", "/((?!_next/|_vercel/|.*opengraph-image|.*\\.(?!md$)).*)"],
};
