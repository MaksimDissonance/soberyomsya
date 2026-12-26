import { readFile } from "node:fs/promises";
import { avatarFilePath, isSafeAvatarFilename } from "@/lib/users/avatar-storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> },
) {
  const { filename } = await context.params;
  if (!isSafeAvatarFilename(filename)) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const bytes = await readFile(avatarFilePath(filename));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
