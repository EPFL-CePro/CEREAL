// Liveness probe: answers 200 "ok" as long as the Next.js server is up.
// Intentionally does not touch the database or auth, so it stays cheap and
// never fails because of a downstream dependency.
export const dynamic = "force-dynamic"

const headers = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "no-store",
}

export function GET() {
  return new Response("ok", { status: 200, headers })
}

export function HEAD() {
  return new Response(null, { status: 200, headers })
}
