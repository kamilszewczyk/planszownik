import { get } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { playPhoto } from "@/db/schema";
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

  const file = await get(photo.url, { access: "private" });
  if (!file || file.statusCode !== 200) return new Response("Not found", { status: 404 });

  return new Response(file.stream, {
    headers: {
      "Content-Type": file.blob.contentType,
      "Content-Length": String(file.blob.size),
      // Each photo URL is unique and never changes.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
