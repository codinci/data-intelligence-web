import type { NextRequest } from "next/server";

import { loadDocument } from "@/lib/cms";

/** Leads to the page of the file on which a figure stands. The CMS says where the file is. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ type: string; uuid: string }> },
): Promise<Response> {
  const { type, uuid } = await params;
  const found = await loadDocument(type, uuid);
  // The page of the document says what is wrong.
  let address = `/documents/${encodeURIComponent(type)}/${encodeURIComponent(uuid)}`;
  if (typeof found !== "string" && found.file) {
    const page = request.nextUrl.searchParams.get("page") ?? "";
    const isPdf = found.file.name.toLowerCase().endsWith(".pdf");
    address = found.file.url + (isPdf && /^[1-9]\d{0,5}$/.test(page) ? `#page=${page}` : "");
  }
  return new Response(null, { status: 307, headers: { Location: address, "Cache-Control": "no-store" } });
}
