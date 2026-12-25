/**
 * Utility helpers for UniversalABComparatorModal.
 */

export function escapeForensicHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const SAMPLER_FILE_EXT_RE = /\.(sf2|sfz|dspreset|nki|vstpreset|multisample|xpm|xpn|adv|exs|talsmpl|txprog|kmp|dls|pti|xrni|zbp|krz|k25|k26|akp|sxt|dwp|dwpatch|neuronikmodel|abdsmpl|zip)$/i;

export function isSamplerBankFilename(name) {
  return SAMPLER_FILE_EXT_RE.test(String(name || '').trim());
}

export function midiToFreqHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function formatLocaleTemplate(template, vars) {
  return String(template ?? '').replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) =>
    Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : `{${k}}`
  );
}

export function getStimulusRenderParams(pattern, midiNote = 60, velocity = 100) {
  const note = Math.max(0, Math.min(127, Math.round(Number.isFinite(midiNote) ? midiNote : 60)));
  const vel = Math.max(1, Math.min(127, Math.round(Number.isFinite(velocity) ? velocity : 100)));
  switch (pattern) {
    case 'staccato_c3':
      return { midiNote: note, velocity: vel, noteHoldSec: 0.12, releaseTailSec: 0.35 };
    case 'arpeggio':
      return { midiNote: note, velocity: vel, noteHoldSec: 1.5, releaseTailSec: 0.5 };
    case 'velocity_step':
      return { midiNote: note, velocity: vel, noteHoldSec: 1.2, releaseTailSec: 0.4 };
    case 'sustained_c3':
    default:
      return { midiNote: note, velocity: vel, noteHoldSec: 1.2, releaseTailSec: 0.45 };
  }
}

export function triggerBinaryDownload(bytes, filename, mimeType = 'application/zip') {
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
