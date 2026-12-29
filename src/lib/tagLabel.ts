export function hashtagLabel(value: string): string {
  const clean = value.trim().replace(/^#+/, "");
  return clean ? `#${clean}` : "";
}
