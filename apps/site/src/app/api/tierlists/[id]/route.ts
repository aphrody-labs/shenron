import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/session";
import { deleteTierlistOwned, updateTierlistOwned } from "@/lib/tierlists";
import { sanitizeTiers } from "@/lib/tierlist-input";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me?.user) {
    return Response.json({ error: "Connexion requise." }, { status: 401 });
  }
  const { id } = await params;
  if (!id) return Response.json({ error: "Identifiant manquant." }, { status: 400 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const b = (body ?? {}) as Record<string, unknown>;
  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (title.length < 2) {
    return Response.json({ error: "Donne un titre à ta tierlist." }, { status: 400 });
  }

  const parsed = sanitizeTiers(b.tiers);
  if (!parsed || parsed.totalItems === 0) {
    return Response.json(
      { error: "Place au moins une carte dans un tier avant d'enregistrer." },
      { status: 400 },
    );
  }
  const description = typeof b.description === "string" ? b.description.trim() : null;

  try {
    const updated = await updateTierlistOwned(id, me.user.id, me.user.roleAdmin === true, {
      title,
      description,
      tiers: parsed.tiers,
    });
    if (!updated) {
      return Response.json({ error: "Tierlist introuvable ou non autorisée." }, { status: 404 });
    }
    revalidatePath("/tierlists");
    revalidatePath(`/tierlists/${updated.slug}`);
    return Response.json({ ok: true, slug: updated.slug });
  } catch (e) {
    console.error("updateTierlistOwned failed:", e);
    return Response.json({ error: "Échec de la mise à jour." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me?.user) {
    return Response.json({ error: "Connexion requise." }, { status: 401 });
  }
  const { id } = await params;
  if (!id) return Response.json({ error: "Identifiant manquant." }, { status: 400 });

  try {
    const ok = await deleteTierlistOwned(id, me.user.id, me.user.roleAdmin === true);
    if (!ok) {
      return Response.json({ error: "Tierlist introuvable ou non autorisée." }, { status: 404 });
    }
    revalidatePath("/tierlists");
    return Response.json({ ok: true });
  } catch (e) {
    console.error("deleteTierlist failed:", e);
    return Response.json({ error: "Échec de la suppression." }, { status: 500 });
  }
}
