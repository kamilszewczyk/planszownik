import { revalidatePath } from "next/cache";
import { savePlayPhoto } from "@/lib/photos";
import { canEditPlay, getPlay, UUID_RE } from "@/lib/plays";
import { getCurrentUser } from "@/lib/session";

const MESSAGES = {
  too_many: "Ta rozgrywka ma już komplet zdjęć (6).",
  too_big: "Zdjęcie jest za duże.",
  bad_type: "To nie jest zdjęcie (JPEG, PNG albo WebP).",
};

/** POST multipart/form-data with `file`: attach a photo to a play. */
export async function POST(request: Request, { params }: RouteContext<"/api/plays/[id]/photos">) {
  const user = await getCurrentUser();
  if (!user || user.status !== "approved") return Response.json({ error: "Zaloguj się ponownie." }, { status: 401 });

  const { id } = await params;
  if (!UUID_RE.test(id)) return Response.json({ error: "Nie znaleziono rozgrywki." }, { status: 404 });
  const play = await getPlay(id);
  if (!play) return Response.json({ error: "Nie znaleziono rozgrywki." }, { status: 404 });
  if (!canEditPlay(play, user.id)) return Response.json({ error: "Nie możesz dodawać zdjęć do tej rozgrywki." }, { status: 403 });

  const file = (await request.formData()).get("file");
  if (!(file instanceof File)) return Response.json({ error: "Brak pliku." }, { status: 400 });

  const result = await savePlayPhoto(id, file, user.id);
  if ("error" in result) return Response.json({ error: MESSAGES[result.error] }, { status: 400 });

  revalidatePath(`/plays/${id}`);
  revalidatePath("/plays");
  revalidatePath("/");
  return Response.json(result, { status: 201 });
}
