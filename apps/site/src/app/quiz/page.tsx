// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { WebApplication, WithContext } from "schema-dts";
import { JsonLd } from "@/components/JsonLd";
import { PageShell } from "@/components/kit";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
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
import "./quiz.css";

export const dynamic = "force-dynamic";

const QUIZ_TITLE = "Examen Dragon Ball — Épreuve Générale & Bulletin /10";
const QUIZ_DESCRIPTION =
  "900 questions triées et sourcées (100 par matière : DB, DBZ, DBS, DBGT, Daima, Dr. Slump, Jaco, Neko Majin, Jeux & SDBH, interviews, databooks), bulletin /10 et classements.";

export const metadata: Metadata = {
  title: QUIZ_TITLE,
  description: QUIZ_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "quiz Dragon Ball",
      "examen Dragon Ball",
      "test culture Dragon Ball",
      "trivia Dragon Ball",
      "questions Dragon Ball",
    ],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: QUIZ_TITLE,
    description:
      "900 questions vérifiées (100 par matière), 9 matières notées /10, moyenne générale et classements communautaires.",
    canonical: "/quiz",
    type: "website",
  }),
};

export default async function QuizPage() {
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

  const appLd: WithContext<WebApplication> = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: QUIZ_TITLE,
    description: QUIZ_DESCRIPTION,
    url: `${SITE_URL}/quiz`,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web Browser",
    inLanguage: "fr",
  };

  return (
    <PageShell width="wide">
      <JsonLd data={appLd} />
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
