import type { NextRequest } from "next/server";
import { avatarSvg, parseAvatarConfigParam } from "@/lib/avatar";

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const config = parseAvatarConfigParam(params.get("c"));
  if (!config) {
    return new Response("Not found", { status: 404 });
  }
  const seed = (params.get("s") ?? "soberyomsya").slice(0, 80);
  const svg = avatarSvg(config, seed);
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
