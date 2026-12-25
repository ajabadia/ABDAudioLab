/**
 * Pure deterministic MIDI CC / NRPN manual table parser (Grey-Box Contract Drafter).
 */

export function parseMidiTableRowsDeterministic(rawText) {
  const lines = String(rawText || '').split(/\r?\n/);
  const extracted = [];
  const seenNames = new Set();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || /^[\|\-\s:=+]+$/.test(line)) continue;
    if (/^(param|parameter|control|nombre)\b.*\b(cc|nrpn|range|rango|type|tipo)\b/i.test(line)) continue;
    if (/^(cc|nrpn)\b.*\b(param|parameter|control|nombre|function)\b/i.test(line)) continue;

    let name = '';
    let midiCc = undefined;
    let nrpn = undefined;
    let rangeHint = '';

    if (line.includes('|')) {
      const cells = line.split('|').map(c => c.trim()).filter(Boolean);
      if (cells.length >= 2) {
        const ccCellIdx = cells.findIndex(c => /^(?:CC\s*)?\d{1,3}$/i.test(c) && parseInt(c.replace(/\D+/g, ''), 10) <= 127);
        const nrpnCellIdx = cells.findIndex(c => /^(?:NRPN\s*)?\d{1,3}\s*[:\/]\s*\d{1,3}$/i.test(c));
        if (nrpnCellIdx !== -1) {
          nrpn = cells[nrpnCellIdx].replace(/^NRPN\s*/i, '').trim();
        } else if (ccCellIdx !== -1) {
          midiCc = parseInt(cells[ccCellIdx].replace(/\D+/g, ''), 10);
        }
        const nameCandidates = cells.filter((_, idx) => idx !== ccCellIdx && idx !== nrpnCellIdx);
        name = nameCandidates[0] || '';
        rangeHint = nameCandidates.slice(1).join(' ');
      }
    } else if (line.includes(',')) {
      const cells = line.split(',').map(c => c.trim()).filter(Boolean);
      if (cells.length >= 2) {
        if (/^(?:CC\s*)?\d{1,3}$/i.test(cells[0])) {
          midiCc = parseInt(cells[0].replace(/\D+/g, ''), 10);
          name = cells[1];
          rangeHint = cells.slice(2).join(' ');
        } else {
          name = cells[0];
          if (/^(?:CC\s*)?\d{1,3}$/i.test(cells[1])) {
            midiCc = parseInt(cells[1].replace(/\D+/g, ''), 10);
          }
          rangeHint = cells.slice(1).join(' ');
        }
      }
    } else {
      const nrpnMatch = line.match(/NRPN\s*[:#]?\s*(\d{1,3}\s*[:\/]\s*\d{1,3})\s+(.+)/i);
      const ccMatch = line.match(/(?:MIDI\s*)?CC\s*#?\s*(\d{1,3})\s*[:\-]?\s+(.+)/i);
      const numFirstMatch = line.match(/^(\d{1,3})\s+([A-Za-z].+)$/);
      if (nrpnMatch) {
        nrpn = nrpnMatch[1].replace(/\s+/g, '');
        name = nrpnMatch[2].trim();
      } else if (ccMatch) {
        const val = parseInt(ccMatch[1], 10);
        if (val >= 0 && val <= 127) midiCc = val;
        name = ccMatch[2].trim();
      } else if (numFirstMatch) {
        const val = parseInt(numFirstMatch[1], 10);
        if (val >= 0 && val <= 127) midiCc = val;
        name = numFirstMatch[2].trim();
      } else if (/^[A-Za-z0-9_\-\s\/]{2,48}$/.test(line)) {
        name = line;
      }
    }

    const inlineRange = name.match(/\s*[\(\[]\s*([^\)\]]+)\s*[\)\]]\s*$/);
    if (inlineRange) {
      rangeHint = `${rangeHint} ${inlineRange[1]}`.trim();
      name = name.replace(/\s*[\(\[]\s*([^\)\]]+)\s*[\)\]]\s*$/, '').trim();
    }

    if (!name || name.length < 2) continue;
    const normKey = name.toLowerCase();
    if (seenNames.has(normKey)) continue;
    seenNames.add(normKey);

    const combinedHints = `${name} ${rangeHint}`.toLowerCase();
    const isSwitch = /(switch|on\s*\/\s*off|toggle|bypass|mute|enable|\b0\s*[-–\/]\s*1\b)/i.test(combinedHints);
    const type = isSwitch ? 'Switch' : 'Knob';

    const ctrlObj = {
      name: name.slice(0, 48),
      type,
      defaultVal: 0.5,
      unit: isSwitch ? 'bool' : '%',
      provenance: 'Inferred'
    };
    if (typeof midiCc === 'number' && !Number.isNaN(midiCc)) {
      ctrlObj.midiCc = midiCc;
    }
    if (nrpn) {
      ctrlObj.nrpn = nrpn;
    }
    extracted.push(ctrlObj);
  }
  return extracted;
}
