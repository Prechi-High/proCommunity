import { isUuidId } from "@/lib/circleCompat";
import { publishCircleContent, type PublishContentInput } from "@/services/circleService";

/** Mirrors local publishes into canonical circle_content when circle id is server-backed. */
export async function mirrorToCircleContent(
  input: PublishContentInput & { type: PublishContentInput["type"] },
): Promise<string | null> {
  if (!isUuidId(input.circleId)) return null;
  try {
    return await publishCircleContent(input);
  } catch (e) {
    console.warn("circle_content mirror failed", e);
    return null;
  }
}