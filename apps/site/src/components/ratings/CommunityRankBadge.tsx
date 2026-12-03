/**
 * Badge podium (#1 / #2 / #3) — server component.
 * Affiché à côté de la moyenne quand la fiche est dans un Top 3.
 *
 * Même pastille de rang que le podium (`RANK_META` : kanji + médaille), plus
 * d'émoji. Le détail (classement, moyenne, nombre de notes) n'est plus confié
 * au seul `title`, invisible au doigt : il est lu par les lecteurs d'écran et la
 * moyenne elle-même s'affiche déjà dans l'en-tête de la fiche.
 */
import { getCommunityRankFor } from "@/lib/community-tops-data";
import type { CommunityTopKind } from "@/lib/community-tops";
import { CommunityRankBadgeView } from "./CommunityRankBadgeView";

export async function CommunityRankBadge({
  kind,
  targetId,
  className = "",
}: {
  kind: CommunityTopKind;
  targetId: string | number;
  className?: string;
}) {
  const info = await getCommunityRankFor(kind, targetId);
  if (!info) return null;
  return <CommunityRankBadgeView info={info} className={className} />;
}
