// An error whose message is written for the person using the system ("Employee not found."). Only these are shown as they are.
// Anything else (a database error, a bug) can contain table names or internals: the person gets a generic message and the server logs the real one.
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserError";
  }
}

export function userMessage(e: unknown, fallback: string): string {
  if (e instanceof UserError) return e.message;
  console.error(fallback, e instanceof Error ? e.message : e);
  return fallback;
}
