export type DispenseKind = "liquid" | "powder";

/** Infer ritual motion variant from product form / category copy. */
export function inferDispenseKind(categoryOrForm?: string | null): DispenseKind {
  const text = (categoryOrForm ?? "").toLowerCase();
  if (text.includes("dry shampoo") || text.includes("dry oil")) {
    return "liquid";
  }
  if (
    text.includes("powder") ||
    text.includes("pressed") ||
    text.includes("compact") ||
    text.includes("palette") ||
    text.includes("bronzer") ||
    text.includes("highlighter") ||
    text.includes("loose") ||
    text.includes("mineral") ||
    (text.includes("dry") && !text.includes("dry skin"))
  ) {
    return "powder";
  }
  return "liquid";
}