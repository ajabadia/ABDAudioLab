/**
 * ContractInspectorModal.js - ABDAudioLab
 *
 * Interactive inspection, editing, photo gallery, and version CRUD manager for Hardware Profile Contracts (Schema 2.0).
 * Re-exports modular implementation from ./contractInspector/*.
 */

export { CANONICAL_DEVICE_TYPES, validateContractSchema } from './contractInspector/contractSchemaValidator.js';
export { ContractVersionStore } from './contractInspector/contractVersionStore.js';
export { optimizeImageToWebP } from './contractInspector/contractImageOptimizer.js';
export { parseMidiTableRowsDeterministic } from './contractInspector/contractMidiParser.js';
export { openContractInspectorModal } from './contractInspector/contractInspectorCore.js';
