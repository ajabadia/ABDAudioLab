import { resolveThemeImage } from './themeImages.js';
import { FACTORY_BRANDS } from './hardwareCatalog.js';

export const UNLISTED_TYPOLOGIES = [
  { id: 'pedal', name: 'Guitar Pedal / Stompbox', deviceType: 'ANALOGUE_PEDAL', image: 'models/pedal_black.webp', details: 'Analogue distortion, overdrive, fuzz, compressor or chorus pedal' },
  { id: 'analog_synth', name: 'Analogue Synthesizer', deviceType: 'ANALOGUE_SYNTH', image: 'models/analog2_black.webp', details: 'Monophonic or polyphonic hardware synth with audio outputs' },
  { id: 'digital_synth', name: 'Digital Synthesizer', deviceType: 'DIGITAL_SYNTH', image: 'models/digital_black.webp', details: 'Digital, FM or Phase Distortion hardware keyboard synthesizer' },
  { id: 'modular', name: 'Eurorack Modular Module', deviceType: 'MANUAL_EURORACK', image: 'models/eurorack2_black.webp', details: 'Modular VCF, VCA, waveshaper or DSP Eurorack module (±10V)' },
  { id: 'rack', name: 'Studio Outboard / Rack (19")', deviceType: 'STUDIO_OUTBOARD', image: 'models/rack_black.webp', details: '19-inch rack compressor, parametric EQ, or channel strip' },
  { id: 'preamp', name: 'Microphone Preamp', deviceType: 'PREAMP', image: 'models/preamp_black.webp', details: 'Discrete transformer or tube microphone preamplifier' },
  { id: 'desktop', name: 'Desktop Audio Module', deviceType: 'DESKTOP_MODULE', image: 'models/desktop_black.webp', details: 'Desktop synthesizer, sound expander or tabletop unit' },
  { id: 'drum_machine', name: 'Drum Machine / Rhythm Unit', deviceType: 'DRUM_MACHINE', image: 'models/drummachine_black.webp', details: 'Analogue or sample-based drum synthesizer / groovebox' },
  { id: 'cabinet', name: 'Speaker Cabinet', deviceType: 'CABINET', image: 'models/cabinet_black.webp', details: 'Guitar/bass speaker cabinet, load box or acoustic monitor' }
];

export function getTargetImageByIdOrName(targetId, targetName) {
  if (!targetId && !targetName) return '';
  for (const brand of FACTORY_BRANDS) {
    if (brand.models) {
      const found = brand.models.find(m => m.id === targetId || m.name === targetName);
      if (found) return found.image;
    }
  }
  for (const typo of UNLISTED_TYPOLOGIES) {
    if (typo.id === targetId || typo.deviceType === targetId) {
      return resolveThemeImage(typo.image);
    }
  }
  return '';
}
