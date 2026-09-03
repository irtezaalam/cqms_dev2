import { ZodError, type ZodSchema } from "zod";

/**
 * Every server action follows the same client-side pattern:
 *   catch (err) { setError(err instanceof Error ? err.message : "..."); }
 * That works fine for a plain `throw new Error("...")`, but schema.parse()
 * throws a ZodError whose .message is a JSON-stringified array of every
 * failing issue — technically an Error, so it sails right past
 * `instanceof Error` and gets shown to the person as a blob of JSON.
 *
 * Using this in place of schema.parse() fixes that at the one place it
 * needs fixing (here) rather than touching every catch block in every
 * form component: it still validates exactly the same way, it just
 * re-throws a clean, single-sentence Error when validation fails.
 */
export function parseInput<T>(schema: ZodSchema<T>, input: unknown): T {
  try {
    return schema.parse(input);
  } catch (err) {
    if (err instanceof ZodError) {
      // 🎯 Prints the precise failing field path and issue to server logs
      console.error(
        "❌ [parseInput] Zod Validation Error:",
        err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" | ")
      );

      const message = err.issues[0]?.message ?? "Invalid input.";
      throw new Error(message);
    }
    throw err;
  }
}
