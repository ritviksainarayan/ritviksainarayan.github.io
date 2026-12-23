// Instantaneous flux of the displayed disks. All distances below are normalized
// by the star radius, so a pan, zoom, or resize cannot change the brightness.
window.transitFlux = function transitFlux(posed) {
  const radius = posed.find(p => p.b.key === 'about').b.rad;
  const shadows = [];
  for (const {x, y, z, b} of posed) {
    if (z <= 0 || b.key === 'about') continue;
    const distance = Math.hypot(x, y);
    if (distance >= radius + b.rad) continue;
    if (b.rad >= radius + distance) return 0;
    shadows.push({x: x / radius, y: y / radius, r: b.rad / radius});
  }
  if (!shadows.length) return 1;

  // The stellar profile is circular. For a single grazing planet, align the
  // integration axis with its separation vector to resolve even a narrow sliver.
  if (shadows.length === 1) {
    const p = shadows[0];
    p.x = Math.hypot(p.x, p.y);
    p.y = 0;
  }

  // Primitive in y of I = 1 - u + u * sqrt(1 - x² - y²), where h² = 1 - x².
  const u = 0.6;
  function light(h, y) {
    return (1 - u) * y + 0.5 * u *
      (y * Math.sqrt(h * h - y * y) + h * h * Math.asin(y / h));
  }

  let left = 1, right = -1;
  for (const p of shadows) {
    left = Math.min(left, p.x - p.r);
    right = Math.max(right, p.x + p.r);
  }
  left = Math.max(-1, left);
  const step = (Math.min(1, right) - left) / 512;
  const low = [], high = [];
  let blocked = 0;
  for (let i = 0; i < 512; i++) {
    const x = left + (i + 0.5) * step;
    const h = Math.sqrt(1 - x * x);
    if (!h) continue;
    let count = 0;
    for (const p of shadows) {
      const d2 = p.r * p.r - (p.x - x) ** 2;
      if (d2 <= 0) continue;
      const half = Math.sqrt(d2);
      const a = Math.max(-h, p.y - half), b = Math.min(h, p.y + half);
      if (a >= b) continue;
      // Sort up to three clipped vertical intervals by their lower endpoints.
      let j = count++;
      while (j && low[j - 1] > a) {
        low[j] = low[j - 1];
        high[j] = high[j - 1];
        j--;
      }
      low[j] = a;
      high[j] = b;
    }
    // Only integrate the part not already blocked by another silhouette.
    let end = -h;
    for (let j = 0; j < count; j++) {
      if (high[j] <= end) continue;
      blocked += light(h, high[j]) - light(h, Math.max(end, low[j]));
      end = high[j];
    }
  }
  return Math.max(0, 1 - blocked * step / (Math.PI * (1 - u / 3)));
};
