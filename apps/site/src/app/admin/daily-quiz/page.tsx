// SPDX-License-Identifier: Apache-2.0
import { readDailyQuizBank } from "@/lib/daily-quiz-db";
import { AdminDailyQuizClient } from "./AdminDailyQuizClient";

export const dynamic = "force-dynamic";

export default async function AdminDailyQuizPage() {
  const questions = await readDailyQuizBank();
  return <AdminDailyQuizClient initialQuestions={questions} />;
}
