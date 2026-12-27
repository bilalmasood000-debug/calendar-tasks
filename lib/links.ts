export type Link = { url: string; label: string };

/** The web links in some text, once each, so they can be tapped. */
export function linksIn(text: string): Link[] {
  const found = text.match(/https?:\/\/[^\s<>"]+/gi) ?? [];
  // A full stop or bracket right after a link belongs to the sentence.
  const urls = new Set(found.map((url) => url.replace(/[.,;:!?)\]'’]+$/, "")));
  return [...urls]
    .filter((url) => URL.canParse(url))
    .map((url) => {
      const { hostname, pathname, search } = new URL(url);
      const path = pathname === "/" ? "" : pathname;
      return { url, label: hostname.replace(/^www\./, "") + path + search };
    });
}
