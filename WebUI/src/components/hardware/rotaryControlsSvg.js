/**
 * Rotary SVG renderers (Knob & RotarySwitch) matching C++ HardwareControlRenderer.
 */

function polarToCartesian(centerX, centerY, r, angleInDegrees) {
  const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
  return {
    x: centerX + (r * Math.cos(angleInRadians)),
    y: centerY + (r * Math.sin(angleInRadians))
  };
}

function describeArc(x, y, r, startAng, endAng) {
  const start = polarToCartesian(x, y, r, endAng);
  const end = polarToCartesian(x, y, r, startAng);
  const largeArcFlag = (endAng - startAng) <= 180 ? '0' : '1';
  return ['M', start.x, start.y, 'A', r, r, 0, largeArcFlag, 0, end.x, end.y].join(' ');
}

export function renderKnobSvg(ps, width = 120, height = 120, isCompact = false) {
  const norm = ps.normalizedValue;
  const minNorm = ps.minNormalized;
  const maxNorm = ps.maxNormalized;

  const dim = Math.min(width, height);
  const startAngle = -135;
  const endAngle = 135;
  const currentAngle = startAngle + norm * (endAngle - startAngle);
  const minAngle = startAngle + minNorm * (endAngle - startAngle);
  const maxAngle = startAngle + maxNorm * (endAngle - startAngle);

  const cx = dim / 2;
  const cy = dim / 2;
  const radius = dim * 0.38;
  const trackRadius = radius - (isCompact ? 4 : 6);
  const strokeW = isCompact ? 3.5 : 5.5;

  const bgTrack = describeArc(cx, cy, trackRadius, startAngle, endAngle);
  const activeArc = describeArc(cx, cy, trackRadius, startAngle, Math.max(startAngle + 0.1, currentAngle));

  const showMinTick = minNorm > 0.01;
  const showMaxTick = maxNorm < 0.99;
  const minTickP1 = polarToCartesian(cx, cy, radius - 8, minAngle);
  const minTickP2 = polarToCartesian(cx, cy, radius + 3, minAngle);
  const maxTickP1 = polarToCartesian(cx, cy, radius - 8, maxAngle);
  const maxTickP2 = polarToCartesian(cx, cy, radius + 3, maxAngle);
  const needleP = polarToCartesian(cx, cy, radius - (isCompact ? 10 : 14), currentAngle);

  return `
    <svg width="${dim}" height="${dim}" viewBox="0 0 ${dim} ${dim}" preserveAspectRatio="xMidYMid meet" style="width:${dim}px; height:${dim}px; aspect-ratio:1/1; max-width:${dim}px; max-height:${dim}px; overflow:visible; display:block; margin:0 auto;">
      <defs>
        <radialGradient id="knobBodyGrad_${dim}" cx="38%" cy="38%" r="62%">
          <stop offset="0%" stop-color="#343d4c" />
          <stop offset="65%" stop-color="#181f28" />
          <stop offset="100%" stop-color="#0d1116" />
        </radialGradient>
      </defs>
      <path d="${bgTrack}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="${strokeW}" stroke-linecap="butt" />
      <path d="${activeArc}" fill="none" stroke="var(--color-accent)" stroke-width="${strokeW}" stroke-linecap="round" />
      ${showMinTick ? `<line x1="${minTickP1.x}" y1="${minTickP1.y}" x2="${minTickP2.x}" y2="${minTickP2.y}" stroke="var(--color-warning)" stroke-width="2" />` : ''}
      ${showMaxTick ? `<line x1="${maxTickP1.x}" y1="${maxTickP1.y}" x2="${maxTickP2.x}" y2="${maxTickP2.y}" stroke="var(--color-warning)" stroke-width="2" />` : ''}
      <circle cx="${cx}" cy="${cy}" r="${radius * 0.74}" fill="url(#knobBodyGrad_${dim})" stroke="var(--color-panel-border)" stroke-width="1.8" />
      <line x1="${cx}" y1="${cy}" x2="${needleP.x}" y2="${needleP.y}" stroke="var(--color-accent)" stroke-width="${isCompact ? 3 : 3.5}" stroke-linecap="round" />
      <circle cx="${cx}" cy="${cy}" r="${isCompact ? 4 : 5.5}" fill="var(--color-text-main)" />
    </svg>
  `;
}

export function renderSwitchSvg(ps, width = 120, height = 120, isCompact = false) {
  const norm = ps.normalizedValue;
  const numPositions = Math.max(2, Math.min(6, ps.steps || 4));
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * (isCompact ? 0.34 : 0.38);

  const startAngle = -135;
  const endAngle = 135;
  const currentAngle = startAngle + norm * (endAngle - startAngle);

  let dotsSvg = '';
  for (let p = 0; p < numPositions; p++) {
    const posNorm = numPositions <= 1 ? 0.5 : (p / (numPositions - 1));
    const posAngle = startAngle + posNorm * (endAngle - startAngle);
    const dotPos = polarToCartesian(cx, cy, radius + (isCompact ? 4 : 6), posAngle);
    dotsSvg += `<circle cx="${dotPos.x}" cy="${dotPos.y}" r="${isCompact ? 2 : 2.5}" fill="rgba(255,255,255,0.4)" />`;
  }

  const needleP = polarToCartesian(cx, cy, radius - (isCompact ? 4 : 6), currentAngle);

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="overflow:visible; display:block; margin:0 auto;">
      <circle cx="${cx}" cy="${cy}" r="${radius}" fill="#161c24" stroke="rgba(255,255,255,0.18)" stroke-width="1.5" />
      ${dotsSvg}
      <line x1="${cx}" y1="${cy}" x2="${needleP.x}" y2="${needleP.y}" stroke="var(--color-accent)" stroke-width="${isCompact ? 2.5 : 3.5}" stroke-linecap="round" />
      <circle cx="${cx}" cy="${cy}" r="${isCompact ? 5 : 7}" fill="#2a3340" stroke="rgba(255,255,255,0.3)" stroke-width="1" />
    </svg>
  `;
}
