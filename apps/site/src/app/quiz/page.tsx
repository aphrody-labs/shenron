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
import "./quiz.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Épreuve de Connaissance — Quizz Dragon Ball Infini | DBFR",
  description:
    "Teste tes connaissances sur Dragon Ball sans arrêt (plus de 1 200 questions sourcées & pièges avec compte à rebours anti-triche), obtiens ta note de 1 à 10 sur ton profil et grimpe dans le classement communautaire.",
  ...ogMeta({
    title: "Épreuve de Connaissance — Quizz Dragon Ball Infini",
    description:
      "Plus de 1 200 questions canoniques & pièges, chrono anti-triche, note /10 sur ton profil et classement des érudits Dragon Ball FR.",
    canonical: "/quiz",
  }),
};

export default async function QuizPage() {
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
