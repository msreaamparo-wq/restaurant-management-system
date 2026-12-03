// Shared HTTP helpers for Edge Functions.
// Never return internal error details or secrets to the client.
const ALLOWED_ORIGIN = Deno.env.get("ALLOWED_ORIGIN") ?? "*";

export const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function errorResponse(message: string, status = 400): Response {
  return json({ error: message }, status);
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Postgres errors raised by our RPCs with SQLSTATE P0001/P0002/42501/28000 carry
 *  user-safe messages. Anything else is replaced with a generic message. */
export function mapDbError(err: { code?: string; message?: string } | null): HttpError {
  const code = err?.code ?? "";
  if (code === "P0001") return new HttpError(422, err!.message!);
  if (code === "P0002") return new HttpError(404, err!.message!);
  if (code === "42501") return new HttpError(403, err!.message ?? "Not allowed");
  if (code === "28000") return new HttpError(401, "Authentication required");
  if (code === "22023" || code === "22P02") return new HttpError(400, "Invalid request");
  console.error("Unexpected database error", code, err?.message);
  return new HttpError(500, "Something went wrong. Please try again.");
}

export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    if (req.method !== "POST") return errorResponse("Method not allowed", 405);
    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof HttpError) return errorResponse(e.message, e.status);
      console.error("Unhandled error", e);
      return errorResponse("Something went wrong. Please try again.", 500);
    }
  };
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
}
