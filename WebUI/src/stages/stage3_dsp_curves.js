/**
 * Stage 3 DSP Acoustic Response & Real Curve Generator
 * ====================================================
 * Computes authentic logarithmic transfer functions, confidence bands (mu +- sigma),
 * real FFT spectra with harmonic distortion components, and phase/group delay curves
 * based on active target hardware parameters and physical measurement points.
 */
export {
  freqToNormX,
  normXToFreq,
  dbToNormY,
  computePointTransferFunction,
  computeSuiteAggregate,
  generateSvgPath,
  generateConfidencePolygon,
  generateFftSpectrum
} from './dspCurves/transferAndPaths.js';

export {
  dbToHeatmapColor,
  generateHeatmapSlices,
  generateSigmaBandData
} from './dspCurves/heatmapAndSigma.js';

export {
  generateThdData,
  generateModulationMatrix,
  analyzeFilterDynamicModulation
} from './dspCurves/thdAndModulation.js';
