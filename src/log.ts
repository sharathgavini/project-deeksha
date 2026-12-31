// The code that PostgreSQL and Node give an error, such as 23505.
export const codeOf = (error: unknown): string | undefined =>
  error instanceof Error && "code" in error && typeof error.code === "string"
    ? error.code
    : undefined;

// The first line of our own code that the error passed through. The stack
// starts with the message, which is cut off first.
function lineOf({ stack = "", message }: Error) {
  const at = stack.indexOf(message);
  return at < 0
    ? undefined
    : stack
        .slice(at + message.length)
        .match(/[\\/]src[\\/]((?:[\w.-]+[\\/])*[\w.-]+:\d+)/)?.[1]
        ?.replaceAll("\\", "/");
}

// Says when, where and what kind, and never the message, which can quote what
// someone wrote.
export function logFailure(where: string, error: unknown) {
  const known = error instanceof Error ? error : undefined;
  console.error(
    [
      new Date().toISOString(),
      where,
      codeOf(error) ?? codeOf(known?.cause) ?? known?.name ?? typeof error,
      known && lineOf(known),
    ]
      .filter(Boolean)
      .join(" "),
  );
}
