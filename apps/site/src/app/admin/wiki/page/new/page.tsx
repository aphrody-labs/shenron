import { WikiEditor } from "@/components/wiki/WikiEditor";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import Link from "next/link";
import { createPage } from "../../_actions";

export const dynamic = "force-dynamic";

export default async function NewWikiPagePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const t = await getTranslations("admin.wikiForms");
  const params = await searchParams;
  const allCategories = await db.query.wikiCategories.findMany({
    where: (category, { eq }) => eq(category.visible, true),
    orderBy: (c, { asc }) => asc(c.order),
  });

  return (
    <div className="w-full max-w-6xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <Link
          href="/admin/wiki"
          className="font-saiyan text-dbz-blue-light hover:text-dbz-orange uppercase"
        >
          {t("back")}
        </Link>
      </div>
      <h1 className="text-4xl font-saiyan text-dbz-orange mb-8">{t("newPage")}</h1>

      <WikiEditor
        categories={allCategories.map((c) => ({ id: c.id, name: c.name }))}
        action={createPage}
        defaultCategoryId={params.category}
        submitLabel={t("create")}
      />
    </div>
  );
}
