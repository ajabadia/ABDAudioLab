import { registerDynamicContractRecipes } from '../stage3_data.js';
import {
  getThemeDrumMachineImage,
  getThemeEurorackImage,
  getThemePedalImage,
  getThemePreampImage,
  getThemeRackImage,
  getThemeAnalogSynthImage,
  getThemeDigitalSynthImage,
  getThemeHardwareImage
} from './themeImages.js';
import { BRAND_BOSS, BRAND_ROLAND } from './factoryBrandsPart1.js';
import { BRAND_KORG } from './factoryBrandsKorg.js';
import { BRAND_BEHRINGER } from './factoryBrandsBehringer.js';
import { BRAND_CASIO, BRAND_YAMAHA } from './factoryBrandsPart3.js';

export const FACTORY_BRANDS = [
  { id: 'unlisted', name: 'Unlisted / Custom Hardware', isUnlisted: true },
  BRAND_BOSS,
  BRAND_ROLAND,
  BRAND_KORG,
  BRAND_BEHRINGER,
  BRAND_CASIO,
  BRAND_YAMAHA
];

function getDefaultModelImageForContract(contract) {
  const cat = String((contract && (contract.category || contract.deviceType)) || '').toLowerCase();
  if (cat.includes('drum') || cat.includes('groovebox') || cat.includes('rhythm')) return getThemeDrumMachineImage();
  if (cat.includes('eurorack') || cat.includes('modular')) return getThemeEurorackImage();
  if (cat.includes('pedal') || cat.includes('stompbox')) return getThemePedalImage();
  if (cat.includes('preamp')) return getThemePreampImage();
  if (cat.includes('rack')) return getThemeRackImage();
  if (cat.includes('analog')) return getThemeAnalogSynthImage();
  if (cat.includes('digital') || cat.includes('fm') || cat.includes('rompler') || cat.includes('midi')) return getThemeDigitalSynthImage();
  return getThemeHardwareImage();
}

export function syncHardwareCatalogFromContracts(contracts) {
  if (!Array.isArray(contracts) || contracts.length === 0) return;
  registerDynamicContractRecipes(contracts);

  for (const c of contracts) {
    if (!c || !c.id || c.id === 'mock_va_synth') continue;

    const brandName = (c.brand || c.manufacturer || 'Generic').trim() || 'Generic';
    let brandEntry = FACTORY_BRANDS.find(
      b => !b.isUnlisted && (b.id.toLowerCase() === brandName.toLowerCase() || b.name.toLowerCase() === brandName.toLowerCase())
    );
    if (!brandEntry) {
      brandEntry = { id: brandName, name: brandName, logo: c.brandLogo || '', models: [] };
      FACTORY_BRANDS.push(brandEntry);
    } else if (!brandEntry.logo && c.brandLogo) {
      brandEntry.logo = c.brandLogo;
    }
    if (!Array.isArray(brandEntry.models)) brandEntry.models = [];

    const normId = String(c.id).toLowerCase().replace(/-/g, '_');
    const aliases = Array.isArray(c.aliases) ? c.aliases.map(a => String(a).toLowerCase().replace(/-/g, '_')) : [];
    const existing = brandEntry.models.find(m => {
      const mNorm = String(m.id || '').toLowerCase().replace(/-/g, '_');
      return mNorm === normId || aliases.includes(mNorm);
    });

    const firstFn = Array.isArray(c.functions) && c.functions.length > 0 ? c.functions[0] : null;
    const rg = (firstFn && firstFn.routingGuide && ((firstFn.routingGuide.steps && firstFn.routingGuide.steps.length) || firstFn.routingGuide.stimulusOutput))
      ? firstFn.routingGuide : (c.routingGuide || {});

    const collectedControls = [];
    if (Array.isArray(c.functions)) {
      for (const fn of c.functions) {
        if (!Array.isArray(fn.controls)) continue;
        for (const ctrl of fn.controls) {
          if (ctrl && ctrl.name && !collectedControls.some(x => x.name === ctrl.name)) {
            collectedControls.push({ name: ctrl.name, type: ctrl.type || 'Knob', defaultVal: typeof ctrl.defaultVal === 'number' ? ctrl.defaultVal : 0.5, unit: ctrl.unit || '' });
          }
        }
      }
    }

    const derivedSteps = Array.isArray(rg.steps) && rg.steps.length > 0
      ? rg.steps
      : [
          rg.stimulusOutput ? `Connect stimulus: ${rg.stimulusOutput}` : 'Connect Audio Interface Out -> Hardware Audio In (or trigger via MIDI).',
          rg.responseInput ? `Connect return: ${rg.responseInput}` : 'Connect Hardware Main Out (L/R) -> Audio Interface Line In.',
          rg.notes || (c.description ? c.description : 'Verify unity gain and zero clipping before capture.')
        ];

    const resolvedImage = c.modelImage || getDefaultModelImageForContract(c);

    if (existing) {
      if (!existing.image) existing.image = resolvedImage;
      if (!existing.category && c.category) existing.category = c.category;
      if (!existing.deviceType && c.deviceType) existing.deviceType = c.deviceType;
      if ((!existing.controls || existing.controls.length === 0) && collectedControls.length > 0) existing.controls = collectedControls;
      if ((!existing.cablingSteps || existing.cablingSteps.length === 0) && derivedSteps.length > 0) existing.cablingSteps = derivedSteps;
      existing.contractData = c;
    } else {
      brandEntry.models.push({
        id: c.id,
        name: c.displayName || c.id,
        shortName: c.model || c.displayName || c.id,
        category: c.category || c.deviceType || 'Hardware Target',
        deviceType: c.deviceType || 'AUTOMATED_MIDI_CC',
        image: resolvedImage,
        midi: !!c.midi,
        protocol: c.deviceType === 'AUTOMATED_SYSEX'
          ? 'Automated SysEx Parameter Control'
          : (c.deviceType === 'AUTOMATED_NRPN' ? 'Automated MIDI NRPN Control' : (c.midi ? 'Automated MIDI CC / NRPN' : 'Manual Hardware Control')),
        routingNotes: (rg.stimulusOutput && rg.responseInput) ? `${rg.stimulusOutput} | ${rg.responseInput}` : (c.description || ''),
        range: c.description || '',
        cablingSteps: derivedSteps,
        controls: collectedControls,
        contractData: c
      });
    }
  }
}
