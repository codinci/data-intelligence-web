/** Says that this server answers. Not whether the CMS and the engine do: it works without them. */
export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
