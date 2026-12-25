export const mockFixturesMethods = {
  loadMockFixture(fixtureFileName) {
    console.log('[WebUI Mock] Cargando fixture de evaluación:', fixtureFileName);
    let mockData = null;

    if (fixtureFileName.includes('approved')) {
      mockData = {
        hasEvaluation: true,
        status: 'Accepted',
        recommendedModelId: 'ZDF_Ladder_Synthetic',
        provenance: 'RFC 8785 Canonical Profile • Farina Sine Sweep',
        sha256: '9a4b2c8e1039d54a2b91834710dfbca418a992e4018274618293740192837461',
        validationEsrDb: -48.2,
        spectralCorrelationRho: 0.9998,
        stimuliPassingRatioPercent: 100,
        enobBits: 19.2,
        validatedDomain: '20 Hz - 24 kHz • Full Dynamic Range',
        combinedUncertaintyDb: 0.35,
        sampleOffset: 0,
        relativeCpuCost: 0.82,
        message: 'All metrological criteria verified within tolerance bounds.',
        canExport: true,
        curves: []
      };
    } else if (fixtureFileName.includes('dexed')) {
      mockData = {
        hasEvaluation: true,
        status: 'Accepted',
        recommendedModelId: 'FM6_Operator_Dexed',
        provenance: 'RFC 8785 Canonical Profile • Multi-Carrier Sweep',
        sha256: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
        validationEsrDb: -33.4,
        spectralCorrelationRho: 0.9850,
        stimuliPassingRatioPercent: 88,
        enobBits: 15.1,
        validatedDomain: '30 Hz - 18 kHz • Linear Velocity',
        combinedUncertaintyDb: 0.82,
        sampleOffset: 0,
        relativeCpuCost: 0.95,
        message: 'Non-linear harmonic distortion above standard threshold; accepted with provenance warning.',
        canExport: true,
        curves: []
      };
    } else if (fixtureFileName.includes('tampered')) {
      mockData = {
        hasEvaluation: true,
        status: 'Rejected',
        recommendedModelId: 'ZDF_Ladder_Synthetic',
        provenance: 'RFC 8785 Canonical Profile • Farina Sine Sweep',
        sha256: 'deadbeef0000111122223333444455556666777788889999aaaabbbbccccdddd',
        validationEsrDb: -12.1,
        spectralCorrelationRho: 0.7200,
        stimuliPassingRatioPercent: 30,
        enobBits: 8.4,
        validatedDomain: '20 Hz - 24 kHz • Full Dynamic Range',
        combinedUncertaintyDb: 3.10,
        sampleOffset: 2,
        relativeCpuCost: 1.15,
        message: 'RFC 8785 Canonical Profile hash mismatch: Model integrity violated or modified post-audit.',
        canExport: false,
        curves: []
      };
    } else if (fixtureFileName.includes('inconclusive')) {
      mockData = {
        hasEvaluation: true,
        status: 'Inconclusive',
        recommendedModelId: 'Analytic_StateVariable',
        provenance: 'RFC 8785 Canonical Profile • Partial Excitation',
        sha256: 'e0e0e0e0f1f1f1f1a2a2a2a2b3b3b3b3c4c4c4c4d5d5d5d5e6e6e6e6f7f7f7f7',
        validationEsrDb: -26.5,
        spectralCorrelationRho: 0.9100,
        stimuliPassingRatioPercent: 62,
        enobBits: 12.0,
        validatedDomain: '100 Hz - 8 kHz (Incomplete Bandwidth)',
        combinedUncertaintyDb: 1.85,
        sampleOffset: 0,
        relativeCpuCost: 0.78,
        message: 'Insufficient holdout excitation points to certify dynamic range across all octaves.',
        canExport: false,
        curves: []
      };
    } else {
      mockData = {
        hasEvaluation: true,
        status: 'Rejected',
        recommendedModelId: 'Direct_Bilinear_IIR',
        provenance: 'RFC 8785 Canonical Profile • Farina Sine Sweep',
        sha256: '888877776666555544443333222211110000aaaabbbbccccddddeeeeffff0000',
        validationEsrDb: -18.4,
        spectralCorrelationRho: 0.8100,
        stimuliPassingRatioPercent: 42,
        enobBits: 10.1,
        validatedDomain: '20 Hz - 24 kHz • Full Dynamic Range',
        combinedUncertaintyDb: 2.45,
        sampleOffset: 1,
        relativeCpuCost: 0.90,
        message: 'ESR exceeds tolerable threshold (-24 dB required). Model fidelity unacceptable.',
        canExport: false,
        curves: []
      };
    }

    this.currentData = mockData;
    this.showToast(`Fixture cargado: ${fixtureFileName}`);
    this.updateSessionSummary();
    this.navigateToStage(5);
  }
};
