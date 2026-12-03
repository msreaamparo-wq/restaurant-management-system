/** Turns Supabase / Edge Function errors into a short message for the UI. */
export function errorMessage(err: unknown): string {
  if (!err) return "Something went wrong.";
  if (typeof err === "string") return err;
  const e = err as { message?: string; context?: unknown };
  if (e.message) return e.message.replace(/^.*?ERROR:\s*/, "");
  return "Something went wrong.";
}
