/* oxlint-disable react/set-state-in-effect -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { Banner } from "@astryxdesign/core/Banner";
import { Lightbox, type LightboxMedia } from "@astryxdesign/core/Lightbox";
import { Overlay } from "@astryxdesign/core/Overlay";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "@/lib/toast";
import { DbRowActions } from "@/components/admin/DbCrud";

/**
 * Grille de médias de l'admin : visionneuse plein écran, rattachement aux fiches
 * du wiki et dépôt de fichiers en lot.
 *
 * Aucune route serveur nouvelle : le dépôt passe par `/api/admin/upload` (qui
 * vérifie déjà la signature binaire du fichier, pas son Content-Type), et
 * l'enregistrement comme le rattachement par `/api/wiki-admin/db_assets`, dont
 * `entityType`/`entityId` sont déjà des colonnes mutables. Ajouter un chemin
 * d'écriture parallèle aurait dupliqué la garde admin et le versionnage.
 */

export type Media = {
  id: number;
  chemin: string;
  url: string;
  role: string | null;
  licence: string | null;
  attribution: string | null;
  octets: number | null;
  largeur: number | null;
  hauteur: number | null;
  typeEntite: string | null;
  idEntite: number | null;
};

/** Entity types a media can be attached to; each label is `admin.mediaGallery.types.<type>`. */
const TYPES = [
  "character",
  "planet",
  "saga",
  "transformation",
  "technique",
  "race",
  "movie",
  "episode",
  "game",
  "databook",
] as const;

type Translate = ReturnType<typeof useTranslations<"admin.mediaGallery">>;

const poids = (octets: number | null, t: Translate) =>
  octets == null
    ? null
    : octets >= 1024 * 1024
      ? t("sizeMb", { size: (octets / 1024 / 1024).toFixed(1) })
      : t("sizeKb", { size: Math.round(octets / 1024) });

export function GalerieMedias({ medias, bucket }: { medias: Media[]; bucket: string }) {
  const router = useRouter();
  const t = useTranslations("admin.mediaGallery");
  const tw = useTranslations("wikiAdminUi");
  const tc = useTranslations("common");
  const [ouvert, setOuvert] = useState<number | null>(null);
  const [selection, setSelection] = useState<Set<number>>(new Set());
  const [occupe, setOccupe] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [depotActif, setDepotActif] = useState(false);

  const basculer = (id: number) =>
    setSelection((s) => {
      const copie = new Set(s);
      if (copie.has(id)) copie.delete(id);
      else copie.add(id);
      return copie;
    });

  // ── Dépôt en lot ───────────────────────────────────────────────────────────
  const champFichiers = useRef<HTMLInputElement>(null);

  async function deposer(fichiers: FileList | null) {
    if (!fichiers?.length) return;
    setErreur(null);
    let poses = 0;
    for (const [index, fichier] of Array.from(fichiers).entries()) {
      setOccupe(
        t("uploadProgress", { index: index + 1, total: fichiers.length, name: fichier.name }),
      );
      try {
        const corps = new FormData();
        corps.append("file", fichier);
        corps.append("subdir", "galerie");
        const envoi = await fetch("/api/admin/upload", { method: "POST", body: corps });
        const donnees = (await envoi.json()) as { path?: string; error?: string };
        if (!envoi.ok || !donnees.path) throw new Error(donnees.error ?? t("uploadRejected"));

        const creation = await fetch("/api/wiki-admin/db_assets", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            path: donnees.path,
            licenseKey: "FAIR-USE-EDITORIAL",
            attribution: `Déposé depuis la galerie — ${fichier.name}`,
            mimeType: fichier.type || null,
            role: "still",
          }),
        });
        if (!creation.ok) throw new Error(t("saveRejected"));
        poses++;
      } catch (e) {
        setErreur(t("fileError", { name: fichier.name, message: (e as Error).message }));
      }
    }
    setOccupe(null);
    if (champFichiers.current) champFichiers.current.value = "";
    if (poses) router.refresh();
  }

  // ── Rattachement ───────────────────────────────────────────────────────────
  const [type, setType] = useState("character");
  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState<{ id: number; name: string }[]>([]);

  useEffect(() => {
    if (recherche.trim().length < 2) {
      setResultats([]);
      return;
    }
    const minuteur = setTimeout(async () => {
      const r = await fetch(
        `/api/admin/entities?type=${type}&q=${encodeURIComponent(recherche)}`,
      ).catch(() => null);
      if (!r?.ok) return;
      setResultats(((await r.json()) as { entities: { id: number; name: string }[] }).entities);
    }, 250);
    return () => clearTimeout(minuteur);
  }, [type, recherche]);

  async function rattacher(idEntite: number | null) {
    setOccupe(idEntite === null ? t("detaching") : t("attaching"));
    setErreur(null);
    for (const id of selection) {
      const r = await fetch(`/api/wiki-admin/db_assets/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          entityType: idEntite === null ? null : type,
          entityId: idEntite,
        }),
      }).catch(() => null);
      if (!r?.ok) setErreur(t("mediaFailed", { id }));
    }
    setOccupe(null);
    setSelection(new Set());
    setRecherche("");
    router.refresh();
  }

  const lightboxMedia = useMemo<LightboxMedia[]>(
    () =>
      medias.map((m, idx) => ({
        type: "image",
        src: m.url,
        alt: m.chemin,
        caption: (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
            <span className="truncate font-mono">
              {`#${m.id} · ${m.chemin} · ${idx + 1}/${medias.length} · ${bucket || t("allBuckets")}`}
            </span>
            <span className="truncate text-white/60">
              {[
                m.attribution,
                m.licence,
                m.largeur && m.hauteur ? `${m.largeur}×${m.hauteur}` : null,
                poids(m.octets, t),
                m.typeEntite ? `${m.typeEntite} #${m.idEntite}` : t("unattached"),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
        ),
      })),
    [medias, bucket, t],
  );

  return (
    <>
      {/* Dépôt en lot : fichiers multiples par dialogue ou glisser-déposer. */}
      <div
        className={`dbz-panel mb-4 flex flex-wrap items-center gap-3 border-2 border-dashed p-3 transition-colors ${
          depotActif ? "border-dbz-orange bg-dbz-orange/10" : "border-dbz-border"
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          setDepotActif(true);
        }}
        onDragLeave={(event: DragEvent<HTMLDivElement>) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setDepotActif(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDepotActif(false);
          void deposer(event.dataTransfer.files);
        }}
      >
        <input
          ref={champFichiers}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          onChange={(e) => deposer(e.target.files)}
          className="text-sm text-white/70 file:mr-3 file:border-2 file:border-dbz-border file:bg-dbz-bg file:px-3 file:py-2 file:text-white file:cursor-pointer hover:file:border-dbz-orange"
        />
        <span className="text-xs text-white/45">{t("dropHint")}</span>
      </div>

      {/*
       * Barre de sélection collante. Le `sticky` et son décalage portent sur une
       * enveloppe, pas sur `.dbz-panel` : la surface ne garde que son dessin, et
       * l'écart se lit d'un coup — 4 rem d'en-tête de site collant (`h-16`) plus
       * une demi-marge. `z-20` passe sous cet en-tête (`z-50`) et au-dessus de la
       * grille de médias.
       */}
      {selection.size > 0 ? (
        <div className="sticky top-[4.5rem] z-20 mb-4">
          <div className="dbz-panel p-3 flex flex-wrap items-center gap-2">
            <strong className="font-saiyan text-dbz-orange text-sm">
              {t("selectedCount", { count: selection.size })}
            </strong>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="bg-dbz-bg border-2 border-dbz-border px-2 py-2 text-white"
            >
              {TYPES.map((entityType) => (
                <option key={entityType} value={entityType}>
                  {t(`types.${entityType}`)}
                </option>
              ))}
            </select>
            <div className="relative flex-1 min-w-[200px]">
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder={t("searchPlaceholder")}
                className="w-full bg-dbz-bg border-2 border-dbz-border px-3 py-2 text-white placeholder:text-white/35 focus:border-dbz-orange outline-none"
              />
              {resultats.length > 0 ? (
                <ul className="absolute z-30 left-0 right-0 mt-1 max-h-64 overflow-auto border-2 border-dbz-orange bg-dbz-bg">
                  {resultats.map((r) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => rattacher(r.id)}
                        className="w-full text-left px-3 py-2 text-sm text-white hover:bg-dbz-orange/20"
                      >
                        {r.name} <span className="text-white/40">#{r.id}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => rattacher(null)}
              className="dbz-button-ghost !text-xs cible-44"
            >
              {t("detach")}
            </button>
            <button
              type="button"
              onClick={() => setSelection(new Set())}
              className="text-xs text-white/50 hover:text-white cible-44"
            >
              {tc("cancel")}
            </button>
          </div>
        </div>
      ) : null}

      {occupe ? (
        <div className="mb-3">
          <Banner status="info" title={occupe} />
        </div>
      ) : null}
      {erreur ? (
        <div className="mb-3">
          <Banner
            status="error"
            title={erreur}
            isDismissable
            dismissLabel={tw("dismiss")}
            onDismiss={() => setErreur(null)}
          />
        </div>
      ) : null}

      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
        {medias.map((m, index) => (
          <figure key={m.id} className="group flex flex-col">
            <div className="relative">
              <div
                className={`overflow-hidden rounded-lg border bg-muted/40 transition-colors ${
                  selection.has(m.id)
                    ? "border-primary ring-2 ring-primary/40"
                    : "border-border group-hover:border-primary/60"
                }`}
              >
                <Overlay
                  showOn="hover-or-focus"
                  scrim="dark"
                  position="bottom"
                  content={
                    <div className="w-full truncate px-2 py-1 font-mono text-[10px] text-white/90">
                      {`#${m.id}${m.role ? ` · ${m.role}` : ""}`}
                    </div>
                  }
                >
                  <AspectRatio ratio={1} fit="contain">
                    <button
                      type="button"
                      onClick={() => setOuvert(index)}
                      className="block h-full w-full"
                      title={m.chemin}
                    >
                      <img
                        src={m.url}
                        alt={m.role ?? m.chemin}
                        loading="lazy"
                        className="h-full w-full object-contain p-1"
                      />
                    </button>
                  </AspectRatio>
                </Overlay>
              </div>
              <label className="absolute top-1 left-1 z-10 flex items-center justify-center w-7 h-7 bg-black/70 border border-white/30 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selection.has(m.id)}
                  onChange={() => basculer(m.id)}
                  aria-label={t("selectMedia", { id: m.id })}
                  className="w-4 h-4 accent-[var(--dbz-orange)]"
                />
              </label>
            </div>
            <figcaption className="mt-1.5 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] text-white/55 font-mono truncate" title={m.chemin}>
                  #{m.id}
                  {m.role ? ` · ${m.role}` : ""}
                </span>
                <DbRowActions table="db_assets" id={m.id} />
              </div>
              <div className="flex flex-wrap gap-1 pt-0.5">
                <a
                  href={`/api/assets/context?src=${encodeURIComponent(m.url)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {tw("context")}
                </a>
                <a
                  href={`/api/assets/compose?src=${encodeURIComponent(m.url)}&layout=card&embed=1`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {tw("cardSvg")}
                </a>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(m.url);
                    toast.success("URL CDN copiée");
                  }}
                  className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {tw("cdn")}
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {m.typeEntite ? (
                  <span className="text-[9px] px-1 py-0.5 border border-dbz-blue-light/40 text-white/60">
                    {m.typeEntite} #{m.idEntite}
                  </span>
                ) : null}
                {m.largeur && m.hauteur ? (
                  <span className="text-[9px] px-1 py-0.5 border border-white/15 text-white/45">
                    {m.largeur}×{m.hauteur}
                  </span>
                ) : null}
                {poids(m.octets, t) ? (
                  <span className="text-[9px] px-1 py-0.5 border border-white/15 text-white/45">
                    {poids(m.octets, t)}
                  </span>
                ) : null}
              </div>
            </figcaption>
          </figure>
        ))}
      </div>

      {/* Astryx Lightbox gallery mode */}
      <Lightbox
        isOpen={ouvert !== null}
        onOpenChange={(next) => {
          if (!next) setOuvert(null);
        }}
        media={lightboxMedia}
        index={ouvert ?? 0}
        onIndexChange={setOuvert}
        hasZoom
      />
    </>
  );
}
