import type { NextRequest } from "next/server";

import { config } from "@/lib/config";
import { figuresCsv } from "@/lib/csv";
import { findFigures } from "@/lib/engine";
import { MAX_EXPORT, readFigureQuery } from "@/lib/figure-query";

export async function GET(request: NextRequest): Promise<Response> {
  const params = request.nextUrl.searchParams;
  const query = readFigureQuery(Object.fromEntries([...params.keys()].map((key) => [key, params.getAll(key)])));
  const found = await findFigures(query, { offset: 0, limit: MAX_EXPORT });
  if (!found) {
    return new Response("The figures cannot be loaded at the moment. Try again in a minute.\n", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return new Response(figuresCsv(found, config.portalPublicUrl), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="figures.csv"',
      "Cache-Control": "no-store",
    },
  });
}
