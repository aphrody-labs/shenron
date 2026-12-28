// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageShell } from "@/components/kit";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { getSessionUser } from "@/lib/session";
import {
  EMPTY_KNOWLEDGE_STATS,
  KNOWLEDGE_QUIZ_BANK,
  KNOWLEDGE_QUIZ_SUBJECT_COUNTS,
  QUIZ_SUBJECTS,
  getNextQuizResetLabel,
  getQuizMonthKey,
  knowledgeRankTitle,
  readKnowledgeLeaderboard,
  readMemberKnowledgeRating,
} from "@/lib/knowledge-quiz-db";
import { KnowledgeQuizClient } from "@/components/quiz/KnowledgeQuizClient";
import "../../quiz/quiz.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Examen Dragon Ball — Épreuve Générale & Bulletin /10",
  description:
    "Examen de connaissance globale sur Dragon Ball (900 questions vérifiées — 100 par matière), bulletin /10 et classements.",
  keywords: mergeKeywords(
    ["canon Dragon Ball", "examen Dragon Ball", "quiz Dragon Ball", "épreuve Dragon Ball"],
    DRAGON_BALL_WIKI_KEYWORDS,
  ),
  ...ogMeta({
    title: "Examen Dragon Ball — Épreuve Générale & Bulletin /10",
    description:
      "900 questions vérifiées (100 par matière), 9 matières notées /10, moyenne générale et classements communautaires.",
    canonical: "/quiz",
  }),
};

/**
 * Remplace l'ancienne page Canon (/wiki/canon) par l'Examen Général Dragon Ball.
 */
export default async function CanonReplacedByQuizPage() {
  const session = await getSessionUser().catch(() => null);
  const authenticated = Boolean(session?.discordId);
  const leaderboard = authenticated
    ? await readKnowledgeLeaderboard(30, "all").catch(() => [])
    : [];
  const stats = authenticated
    ? await readMemberKnowledgeRating(session!.discordId).catch(() => ({
        ...EMPTY_KNOWLEDGE_STATS,
      }))
    : null;

  const subjects = QUIZ_SUBJECTS.map((s) => ({
    ...s,
    totalQuestions: KNOWLEDGE_QUIZ_SUBJECT_COUNTS[s.id] ?? 0,
  }));

  return (
    <PageShell width="wide">
      <KnowledgeQuizClient
        initialAuthenticated={Boolean(session?.discordId)}
        discordId={session?.discordId ?? null}
        totalQuestions={KNOWLEDGE_QUIZ_BANK.length}
        subjects={subjects}
        monthKey={getQuizMonthKey()}
        nextResetLabel={getNextQuizResetLabel()}
        initialStats={stats}
        initialRankTitle={stats ? knowledgeRankTitle(stats.score10) : null}
        initialLeaderboard={leaderboard}
      />
    </PageShell>
  );
}
