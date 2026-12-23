import { safeUrl } from "./items.js";

export const MATERIAL_KINDS = [{ value: "", label: "All" }, { value: "link", label: "Links" }, { value: "note", label: "Text notes" }];

/** An item with both a link and a note counts as both. */
export function filterMaterial(items, kind) {
  const material = items.filter((i) => i.type === "material");
  if (kind === "link") return material.filter((i) => safeUrl(i.url));
  if (kind === "note") return material.filter((i) => i.body);
  return material;
}
