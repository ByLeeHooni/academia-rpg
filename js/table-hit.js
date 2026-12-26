// One compact alpha mask per decoded image, shared by all picks on that image.
const cache = new WeakMap();
export function opaque(image, u, v) {
  if (!image?.naturalWidth || u < 0 || v < 0 || u >= 1 || v >= 1) return false;
  let mask = cache.get(image);
  if (!mask) {
    const c = document.createElement("canvas");
    c.width = Math.min(768, image.naturalWidth);
    c.height = Math.min(768, image.naturalHeight);
    const ctx = c.getContext("2d");
    ctx.drawImage(image, 0, 0, c.width, c.height);
    const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
    const alpha = new Uint8Array(c.width * c.height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3];
    mask = { alpha, w: c.width, h: c.height };
    cache.set(image, mask);
  }
  return (
    mask.alpha[Math.floor(v * mask.h) * mask.w + Math.floor(u * mask.w)] >= 31
  );
}

export function flatPick(container, e) {
  const rect = container.getBoundingClientRect();
  for (let i = container.children.length - 1; i >= 0; i--) {
    const img = container.children[i];
    const dx = e.clientX - rect.left - img.offsetLeft,
      dy = e.clientY - rect.top - img.offsetTop;
    const a =
      (parseFloat(img.style.getPropertyValue("--angle")) * Math.PI) / 180;
    const u = (dx * Math.cos(a) + dy * Math.sin(a)) / img.offsetWidth + 0.5;
    const v = (dy * Math.cos(a) - dx * Math.sin(a)) / img.offsetHeight + 0.5;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
    if (img.classList.contains("round")) {
      if (Math.hypot(u - 0.5, v - 0.5) <= 0.5) return i;
    } else if (
      opaque(
        img,
        (Number(img.dataset.slot || 0) + u) /
          (img.dataset.slot === undefined ? 1 : 4),
        v,
      )
    )
      return i;
  }
}
