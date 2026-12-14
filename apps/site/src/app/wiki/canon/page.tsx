// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageShell } from "@/components/kit";
import { ogMeta } from "@/lib/og";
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
  title: "Examen Dragon Ball — Épreuve Générale & Bulletin /10 | DBFR",
  description:
    "Examen de connaissance globale sur Dragon Ball (5 000+ questions : DB, DBZ, DBS, DBGT, Daima, Dr. Slump, SDBH, interviews, databooks, WSJ/V-Jump), bulletin par matière /10 et classements.",
  ...ogMeta({
    title: "Examen Dragon Ball — Épreuve Générale & Bulletin /10",
    description:
      "Plus de 5 000 questions sur tout l'univers Dragon Ball, 9 matières notées /10, moyenne générale et classements communautaires.",
    canonical: "/quiz",
  }),
};

/**
 * Remplace l'ancienne page Canon (/wiki/canon) par l'Examen Général Dragon Ball.
 */
export default async function CanonReplacedByQuizPage() {
  const [session, leaderboard] = await Promise.all([
    getSessionUser().catch(() => null),
    readKnowledgeLeaderboard(30, "all").catch(() => []),
  ]);
  const stats = session?.discordId
    ? await readMemberKnowledgeRating(session.discordId).catch(() => ({ ...EMPTY_KNOWLEDGE_STATS }))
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
