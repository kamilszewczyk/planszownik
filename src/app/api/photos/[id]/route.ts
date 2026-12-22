import { eq } from "drizzle-orm";
import { db } from "@/db";
import { playPhoto } from "@/db/schema";
import { readPhoto } from "@/lib/photos";
import { UUID_RE } from "@/lib/plays";
import { getCurrentUser } from "@/lib/session";

/** Streams a private play photo to signed-in group members. */
export async function GET(_request: Request, { params }: RouteContext<"/api/photos/[id]">) {
  const user = await getCurrentUser();
  if (!user || user.status !== "approved") return new Response("Unauthorized", { status: 401 });

  const { id } = await params;
  if (!UUID_RE.test(id)) return new Response("Not found", { status: 404 });
  const photo = await db.query.playPhoto.findFirst({ where: eq(playPhoto.id, id), columns: { url: true } });
  if (!photo) return new Response("Not found", { status: 404 });

  const file = await readPhoto(photo.url);
  if (!file) return new Response("Not found", { status: 404 });

  return new Response(file.body, {
    headers: {
      "Content-Type": file.contentType,
      "Content-Length": String(file.size),
      // Each photo URL is unique and never changes.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
