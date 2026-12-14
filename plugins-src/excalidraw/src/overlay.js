// Where the link button and the file-name labels go. Pure: scene coordinates in, positions on the canvas out.
import { linkName } from "./file.js";

const screen = (x, y, s) => ({ x: (x + s.scrollX) * s.zoom.value, y: (y + s.scrollY) * s.zoom.value });

/** The box of an element, allowing for lines and arrows that run left or up of their origin (rotation is ignored: labels only). */
export function bounds(e) {
  const xs = e.points?.length ? e.points.map((p) => e.x + p[0]) : [e.x, e.x + e.width];
  const ys = e.points?.length ? e.points.map((p) => e.y + p[1]) : [e.y, e.y + e.height];
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

/** The file name a label shows: no folders, no ".md". */
export const shortName = (name) => name.split("/").pop().replace(/\.md$/i, "");

export function overlayFor(elements, s) {
  const live = elements.filter((e) => !e.isDeleted);
  const chosen = live.filter((e) => s.selectedElementIds?.[e.id]);
  const chips = live.flatMap((e) => {
    const name = linkName(e.link);
    if (!name) return [];
    const b = bounds(e), p = screen((b.left + b.right) / 2, b.bottom, s);
    return [{ id: e.id, link: e.link, name: shortName(name), selected: !!s.selectedElementIds?.[e.id], x: p.x, y: p.y + 6 }];
  });
  let button = null;
  // not while something is being drawn, dragged or typed: the button must not get in the way
  if (chosen.length && !s.editingTextElement && !s.newElement && !s.selectedElementsAreBeingDragged && !s.resizingElement) {
    const boxes = chosen.map(bounds);
    const left = Math.min(...boxes.map((b) => b.left)), right = Math.max(...boxes.map((b) => b.right)), top = Math.min(...boxes.map((b) => b.top));
    const p = screen((left + right) / 2, top, s);
    button = { x: p.x, y: Math.max(8, p.y - 52), linked: chosen.every((e) => linkName(e.link)) };
  }
  // Excalidraw's own link popup shows the raw [[path]]: hidden when the selection is only file links (the label does its job)
  return { button, chips, hidePopup: chosen.length > 0 && chosen.every((e) => linkName(e.link)) };
}
