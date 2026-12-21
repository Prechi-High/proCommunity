/** Parse JSON error bodies from `supabase.functions.invoke` failures. */
export async function readInvokeError(error: unknown): Promise<string | undefined> {
  if (!error || typeof error !== "object") return undefined;
  const context = (
    error as {
      context?: { json?: () => Promise<unknown> } | { error?: unknown; message?: unknown };
    }
  ).context;
  if (context && typeof (context as { json?: unknown }).json === "function") {
    try {
      const body = await (context as { json: () => Promise<any> }).json();
      if (typeof body?.error === "string" && body.error.trim()) return body.error;
      if (typeof body?.message === "string" && body.message.trim()) return body.message;
    } catch {
      /* response body already consumed or not JSON */
    }
  } else if (context && typeof context === "object") {
    const body = context as { error?: unknown; message?: unknown };
    if (typeof body.error === "string" && body.error.trim()) return body.error;
    if (typeof body.message === "string" && body.message.trim()) return body.message;
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return undefined;
}

/** Prefer edge-function JSON error, then payload error field, then transport message. */
export async function resolveInvokeFailure(
  error: unknown,
  data?: unknown,
): Promise<string> {
  const fromTransport = await readInvokeError(error);
  if (fromTransport) return fromTransport;
  if (data && typeof data === "object" && "error" in data) {
    const payload = (data as { error?: unknown }).error;
    if (typeof payload === "string" && payload.trim()) return payload;
  }
  return error instanceof Error ? error.message : "Request failed.";
}