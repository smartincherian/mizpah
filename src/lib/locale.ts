import "server-only";
import { headers } from "next/headers";

/** Viewer's preferred locale from the browser's Accept-Language header. */
export async function getLocale(): Promise<string> {
  const header = (await headers()).get("accept-language") ?? "";
  for (const part of header.split(",")) {
    const tag = part.split(";")[0].trim();
    if (!tag || tag === "*") continue;
    try {
      if (Intl.DateTimeFormat.supportedLocalesOf([tag]).length) return tag;
    } catch {
      // invalid tag; try the next one
    }
  }
  return "en-US";
}
