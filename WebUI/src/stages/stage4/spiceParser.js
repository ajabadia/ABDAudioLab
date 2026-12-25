/**
 * Parses external SPICE AC analysis exports (e.g. LTSpice .txt/.csv), standard CSVs, or JSON curves.
 */
export function parseSpiceOrCsv(text) {
  if (!text || typeof text !== 'string') return [];
  const trimmed = text.trim();

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : (parsed.points || parsed.data || parsed.curve || []);
      if (Array.isArray(arr) && arr.length > 0) {
        return arr.map(item => {
          if (Array.isArray(item)) return { freq: Number(item[0]), mag: Number(item[1]) };
          return {
            freq: Number(item.freq || item.f || item.frequency || 0),
            mag: Number(item.mag || item.magDb || item.db || item.magnitude || 0),
            phase: (item.phase != null ? Number(item.phase) : null)
          };
        }).filter(pt => Number.isFinite(pt.freq) && Number.isFinite(pt.mag) && pt.freq > 0)
          .sort((a, b) => a.freq - b.freq);
      }
    } catch (e) {
      // Fall through to text line parser
    }
  }

  const lines = trimmed.split(/\r?\n/);
  const points = [];

  for (let line of lines) {
    line = line.trim();
    if (!line || line.startsWith('#') || line.startsWith('//') || line.startsWith(';') || line.toLowerCase().startsWith('freq')) {
      continue;
    }

    const ltMatch = line.match(/^([0-9.eE+-]+)[\t, ]+\(?\s*([+-]?[0-9.eE+-]+)\s*dB(?:,\s*([+-]?[0-9.eE+-]+))?/i);
    if (ltMatch) {
      const freq = parseFloat(ltMatch[1]);
      const mag = parseFloat(ltMatch[2]);
      const phase = ltMatch[3] ? parseFloat(ltMatch[3]) : null;
      if (Number.isFinite(freq) && Number.isFinite(mag) && freq > 0) {
        points.push({ freq, mag, phase });
        continue;
      }
    }

    const tokens = line.split(/[,\t; ]+/).filter(Boolean);
    if (tokens.length >= 2) {
      const freq = parseFloat(tokens[0]);
      const mag = parseFloat(tokens[1]);
      const phase = tokens.length >= 3 ? parseFloat(tokens[2]) : null;
      if (Number.isFinite(freq) && Number.isFinite(mag) && freq > 0) {
        points.push({ freq, mag, phase });
      }
    }
  }

  points.sort((a, b) => a.freq - b.freq);
  return points;
}

/**
 * Log-frequency linear interpolation helper
 */
export function interpolateAtFreq(sortedPts, targetFreq) {
  if (!sortedPts || sortedPts.length === 0) return null;
  if (targetFreq <= sortedPts[0].freq) return sortedPts[0].mag;
  if (targetFreq >= sortedPts[sortedPts.length - 1].freq) return sortedPts[sortedPts.length - 1].mag;

  let low = 0;
  let high = sortedPts.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (sortedPts[mid].freq === targetFreq) return sortedPts[mid].mag;
    if (sortedPts[mid].freq < targetFreq) low = mid + 1;
    else high = mid - 1;
  }
  const p0 = sortedPts[high];
  const p1 = sortedPts[low];
  if (!p0 || !p1) return null;

  const logF = Math.log10(targetFreq);
  const logF0 = Math.log10(p0.freq);
  const logF1 = Math.log10(p1.freq);
  const frac = (logF - logF0) / (logF1 - logF0);
  return p0.mag + frac * (p1.mag - p0.mag);
}
