// SPDX-License-Identifier: Apache-2.0
import { SITE_URL } from "@/lib/config";

export const revalidate = 86400;

/**
 * OpenSearch 1.1 description document enabling direct browser address-bar search
 * and reinforcing WebSite SearchAction entity discovery.
 */
export function GET() {
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">',
    "  <ShortName>DBFR</ShortName>",
    "  <Description>Rechercher dans l&apos;encyclopédie Dragon Ball France : personnages, techniques, sagas, manga, databooks et actualités.</Description>",
    '  <InputEncoding>UTF-8</InputEncoding>',
    `  <Image width="48" height="48" type="image/png">${SITE_URL}/favicon-48.png</Image>`,
    `  <Url type="text/html" method="get" template="${SITE_URL}/wiki/search?q={searchTerms}"/>`,
    `  <Url type="application/opensearchdescription+xml" rel="self" template="${SITE_URL}/opensearch.xml"/>`,
    "</OpenSearchDescription>",
  ].join("\n");

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/opensearchdescription+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
    },
  });
}
