/**
 * Linear & switch/port SVG renderers (Slider, JackPort, Button) + dispatcher.
 */
import { renderKnobSvg, renderSwitchSvg } from './rotaryControlsSvg.js';

export function renderSliderSvg(ps, width = 80, height = 180, isCompact = false) {
  const norm = ps.normalizedValue;
  const trackW = isCompact ? 8 : 10;
  const trackH = Math.max(70, height - (isCompact ? 36 : 46));
  const cx = width / 2;
  const trackX = cx - trackW / 2;
  const trackY = (height - trackH) / 2;

  const fillH = trackH * norm;
  const fillY = trackY + trackH - fillH;

  const handleW = isCompact ? 36 : 46;
  const handleH = isCompact ? 14 : 18;
  const handleY = trackY + trackH * (1.0 - norm) - (handleH / 2);
  const handleX = cx - handleW / 2;

  const ticks = [0, 0.25, 0.5, 0.75, 1.0];
  const tickLines = ticks.map(t => {
    const ty = trackY + trackH * (1.0 - t);
    const isMajor = t === 0 || t === 0.5 || t === 1.0;
    const len = isMajor ? 8 : 4;
    return `
      <line x1="${trackX - len - 2}" y1="${ty}" x2="${trackX - 2}" y2="${ty}" stroke="rgba(255,255,255,${isMajor ? '0.35' : '0.15'})" stroke-width="${isMajor ? 1.5 : 1}" />
      <line x1="${trackX + trackW + 2}" y1="${ty}" x2="${trackX + trackW + len + 2}" y2="${ty}" stroke="rgba(255,255,255,${isMajor ? '0.35' : '0.15'})" stroke-width="${isMajor ? 1.5 : 1}" />
    `;
  }).join('');

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" style="width:${width}px; height:${height}px; max-width:${width}px; max-height:${height}px; overflow:visible; display:block; margin:0 auto;">
      ${tickLines}
      <rect x="${trackX}" y="${trackY}" width="${trackW}" height="${trackH}" rx="${trackW / 2}" fill="#0d1117" stroke="rgba(255,255,255,0.18)" stroke-width="1.2" />
      <rect x="${trackX}" y="${fillY}" width="${trackW}" height="${fillH}" rx="${trackW / 2}" fill="var(--color-accent)" opacity="0.85" />
      <rect x="${handleX}" y="${handleY}" width="${handleW}" height="${handleH}" rx="3" fill="#222834" stroke="var(--color-panel-border)" stroke-width="1.4" />
      <line x1="${handleX + 4}" y1="${handleY + handleH / 2}" x2="${handleX + handleW - 4}" y2="${handleY + handleH / 2}" stroke="var(--color-accent)" stroke-width="2" stroke-linecap="round" />
    </svg>
  `;
}

export function renderJackPortSvg(ps, width = 120, height = 120, isCompact = false) {
  const isPatched = ps.normalizedValue > 0.5;
  const cx = width / 2;
  const cy = height / 2;
  const outerR = Math.min(width, height) * (isCompact ? 0.32 : 0.36);
  const washerR = outerR * 0.65;
  const holeR = outerR * 0.35;
  const pinR = outerR * 0.22;

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="overflow:visible; display:block; margin:0 auto;">
      <circle cx="${cx}" cy="${cy}" r="${outerR}" fill="#2a2e36" stroke="#4a5260" stroke-width="2" />
      <circle cx="${cx}" cy="${cy}" r="${washerR}" fill="#717a8a" stroke="#8d97a8" stroke-width="1" />
      <circle cx="${cx}" cy="${cy}" r="${holeR}" fill="#0a0c10" />
      <circle cx="${cx}" cy="${cy}" r="${pinR}" fill="${isPatched ? 'var(--color-accent)' : 'var(--color-danger)'}" />
      ${isPatched ? `<circle cx="${cx}" cy="${cy}" r="${pinR * 1.5}" fill="none" stroke="var(--color-accent)" stroke-width="1" opacity="0.4" />` : ''}
    </svg>
  `;
}

export function renderButtonSvg(ps, width = 120, height = 120, isCompact = false) {
  const isOn = ps.normalizedValue > 0.5;
  const size = Math.min(width, height) * (isCompact ? 0.52 : 0.60);
  const cx = width / 2;
  const cy = height / 2;
  const x = cx - size / 2;
  const y = cy - size / 2;
  const ledR = size * 0.18;

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="overflow:visible; display:block; margin:0 auto;">
      <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="8" fill="#1e222a" stroke="rgba(255,255,255,0.2)" stroke-width="1.5" />
      <rect x="${x + 3}" y="${y + 3}" width="${size - 6}" height="${size - 6}" rx="6" fill="#14171d" />
      <circle cx="${cx}" cy="${cy}" r="${ledR}" fill="${isOn ? 'var(--color-accent)' : 'var(--color-panel-border)'}" />
      ${isOn ? `
        <circle cx="${cx}" cy="${cy}" r="${ledR * 1.6}" fill="none" stroke="var(--color-accent)" stroke-width="1.5" opacity="0.4" />
        <circle cx="${cx - ledR * 0.3}" cy="${cy - ledR * 0.3}" r="${ledR * 0.35}" fill="rgba(255,255,255,0.7)" />
      ` : ''}
    </svg>
  `;
}

export function renderControlVisual(ps, width = 120, height = 120, isCompact = false) {
  switch (ps.controlType) {
    case 'Slider':
      return renderSliderSvg(ps, width, height, isCompact);
    case 'JackPort':
      return renderJackPortSvg(ps, width, height, isCompact);
    case 'Button':
      return renderButtonSvg(ps, width, height, isCompact);
    case 'Switch':
      return renderSwitchSvg(ps, width, height, isCompact);
    case 'Knob':
    default:
      return renderKnobSvg(ps, width, height, isCompact);
  }
}
