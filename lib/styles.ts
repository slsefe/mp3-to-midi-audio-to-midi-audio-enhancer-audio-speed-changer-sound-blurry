/** Class names joined, skipping the empty ones. */
export function join(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(" ");
}
