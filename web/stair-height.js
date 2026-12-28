// Two 10-step flights, linked by the rear landing. Camera uses a ramp;
// character cutouts stand on the actual tread. Coordinates are plan units.
export function stairRise(x, y, smooth = true) {
  if (x < 1155 || x > 1341 || y < 662 || y > 870) return 0;
  if (y >= 810) return 41.5;
  if (y <= 710) return x < 1248 ? 83 : 0;
  const step = (x < 1248 ? 810 - y : y - 710) / 10;
  return (x < 1248 ? 41.5 : 0) + (smooth ? step * 4.15 : Math.ceil(step) * 4.15 + .44);
}
