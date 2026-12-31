import type { NextRequest } from "next/server";

import { config } from "@/lib/config";
import { csvName, figuresCsv } from "@/lib/csv";
import { findFigures } from "@/lib/engine";
import { MAX_EXPORT, readFigureQuery } from "@/lib/figure-query";
import { MAX_VALUES } from "@/lib/query";

export async function GET(request: NextRequest): Promise<Response> {
  const params = request.nextUrl.searchParams;
  const query = readFigureQuery(Object.fromEntries([...params.keys()].map((key) => [key, params.getAll(key)])));
  if (query.isCut) {
    // A page can say what it left out. A table cannot.
    return problem(400, `Choose at most ${MAX_VALUES} values of one filter.`);
  }
  const found = await findFigures(query, { offset: 0, limit: MAX_EXPORT });
  if (!found) {
    return problem(503, "The figures cannot be loaded at the moment. Try again in a minute.");
  }
  return new Response(figuresCsv(found, config.portalPublicUrl), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${csvName(found.items.length, found.total)}"`,
      "Cache-Control": "no-store",
    },
  });
}

function problem(status: number, text: string): Response {
  return new Response(`${text}\n`, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
