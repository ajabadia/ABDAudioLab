/**
 * Canonical device types and Schema 2.0 contract validator.
 */

export const CANONICAL_DEVICE_TYPES = [
  'AUTOMATED_MIDI_CC',
  'AUTOMATED_SYSEX',
  'AUTOMATED_NRPN',
  'ANALOGUE_PEDAL',
  'MANUAL_EURORACK',
  'MANUAL_SYNTH',
  'MANUAL_PROMPT',
  'MOCK_DSP'
];

export function validateContractSchema(contract) {
  const errors = [];
  if (!contract) {
    errors.push('Contract payload is empty or invalid.');
    return errors;
  }
  const name = contract.displayName || contract.name;
  if (!name || !String(name).trim()) {
    errors.push('Commercial Display Name (displayName) is required.');
  }
  if (!contract.id || !String(contract.id).trim()) {
    errors.push('Canonical Identifier (id) is required.');
  }
  if (!contract.deviceType || !CANONICAL_DEVICE_TYPES.includes(contract.deviceType)) {
    errors.push(`Invalid deviceType (${contract.deviceType}). Must be one of: ${CANONICAL_DEVICE_TYPES.join(', ')}`);
  }

  if (contract.lifecycle && Array.isArray(contract.lifecycle.preSessionSetup)) {
    contract.lifecycle.preSessionSetup.forEach((act, idx) => {
      if (act.method === 'MIDI_CC' || act.method === 'NRPN') {
        if (typeof act.channel === 'number' && (act.channel < 1 || act.channel > 16)) {
          errors.push(`Setup Action #${idx + 1}: MIDI Channel out of range 1-16 (current: ${act.channel}).`);
        }
        if (typeof act.cc === 'number' && (act.cc < 0 || act.cc > 127)) {
          errors.push(`Setup Action #${idx + 1}: Controller CC out of range 0-127 (current: ${act.cc}).`);
        }
      }
    });
  }

  if (Array.isArray(contract.controls)) {
    contract.controls.forEach((c, idx) => {
      if (!c.name || !String(c.name).trim()) {
        errors.push(`Control #${idx + 1}: Must have a valid name.`);
      }
      if (typeof c.defaultVal === 'number' && (c.defaultVal < 0 || c.defaultVal > 1)) {
        errors.push(`Control "${c.name || idx + 1}": Normalized default value must be between 0.0 and 1.0.`);
      }
    });
  }

  return errors;
}
