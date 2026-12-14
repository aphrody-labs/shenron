// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageShell } from "@/components/kit";
import { ogMeta } from "@/lib/og";
import { getSessionUser } from "@/lib/session";
import {
  EMPTY_KNOWLEDGE_STATS,
  KNOWLEDGE_QUIZ_BANK,
  knowledgeRankTitle,
  readKnowledgeLeaderboard,
  readMemberKnowledgeRating,
} from "@/lib/knowledge-quiz-db";
import { KnowledgeQuizClient } from "@/components/quiz/KnowledgeQuizClient";
import "../../quiz/quiz.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Épreuve de Connaissance — Quizz Dragon Ball | DBFR",
  description:
    "Quizz infini Dragon Ball avec compte à rebours anti-triche, questions pièges sourcées, note de connaissance de 1 à 10 sur ton profil et classement communautaire.",
  ...ogMeta({
    title: "Épreuve de Connaissance — Quizz Dragon Ball",
    description:
      "Plus de 1 200 questions canoniques & pièges, chrono anti-triche, note /10 sur ton profil et classement communautaire.",
    canonical: "/quiz",
  }),
};

/**
 * Remplace l'ancienne page Canon (/wiki/canon) par l'Épreuve de Connaissance (Quizz Infini Dragon Ball).
 */
export default async function CanonReplacedByQuizPage() {
  const [session, leaderboard] = await Promise.all([
    getSessionUser().catch(() => null),
    readKnowledgeLeaderboard(30).catch(() => []),
  ]);
  const stats = session?.discordId
    ? await readMemberKnowledgeRating(session.discordId).catch(() => ({ ...EMPTY_KNOWLEDGE_STATS }))
    : null;

  return (
    <PageShell width="wide">
      <KnowledgeQuizClient
        initialAuthenticated={Boolean(session?.discordId)}
        discordId={session?.discordId ?? null}
        totalQuestions={KNOWLEDGE_QUIZ_BANK.length}
        initialStats={stats}
        initialRankTitle={stats ? knowledgeRankTitle(stats.score10) : null}
        initialLeaderboard={leaderboard}
      />
    </PageShell>
  );
}
