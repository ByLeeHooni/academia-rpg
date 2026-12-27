export function flatPick(container, e, maps) {
  for (let i = container.children.length - 1; i >= 0; i--) {
    const img = container.children[i];
    if (img.classList.contains("map") !== maps) continue;
    const rect = img.getBoundingClientRect();
    if (
      !rect.width ||
      !rect.height ||
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    )
      continue;
    const dx = e.clientX - rect.left - rect.width / 2,
      dy = e.clientY - rect.top - rect.height / 2;
    const style = getComputedStyle(img);
    const a =
      (parseFloat(img.style.getPropertyValue("--angle")) * Math.PI) / 180;
    const u =
      (dx * Math.cos(a) + dy * Math.sin(a)) / parseFloat(style.width) + 0.5;
    const v =
      (dy * Math.cos(a) - dx * Math.sin(a)) / parseFloat(style.height) + 0.5;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
    if (!img.classList.contains("round") || Math.hypot(u - 0.5, v - 0.5) <= 0.5)
      return i;
  }
}
