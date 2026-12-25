/**
 * Persistence layer for contract versions using localStorage.
 */

export class ContractVersionStore {
  static getStorageKey(baseId) {
    const cleanId = String(baseId || 'custom_device').toLowerCase().replace(/[^a-z0-9_]/g, '_');
    return `abdaudiolab_contract_versions_${cleanId}`;
  }

  static getVersions(baseId, factoryContract = null) {
    const key = this.getStorageKey(baseId);
    let userVersions = [];
    try {
      const stored = localStorage.getItem(key);
      if (stored) userVersions = JSON.parse(stored);
    } catch (e) {
      console.warn('[ContractVersionStore] Error loading versions from storage:', e);
    }

    const all = [];
    const isRealFactory = !!(factoryContract && !baseId.startsWith('custom_') && factoryContract.isFactory !== false);
    if (isRealFactory) {
      const fCopy = JSON.parse(JSON.stringify(factoryContract));
      all.push({
        id: `${baseId}_v1_0_0_factory`,
        baseProfileId: baseId,
        versionNumber: '1.0.0',
        name: `${fCopy.displayName || fCopy.name || 'Device'} (Factory Official)`,
        notes: 'Certified official factory contract.',
        author: 'ABDAudioLab Factory',
        createdAt: '2026-01-01T00:00:00Z',
        isFactory: true,
        isDraft: false,
        isConsolidated: true,
        contract: fCopy
      });
    }

    if (Array.isArray(userVersions)) {
      userVersions.forEach(v => all.push(v));
    }

    if (all.length === 0) {
      const initContract = factoryContract ? JSON.parse(JSON.stringify(factoryContract)) : {};
      initContract.schemaVersion = '2.0';
      if (!initContract.displayName && !initContract.name) {
        initContract.displayName = 'Custom Equipment';
      }
      all.push({
        id: `${baseId}_v1_0_0_custom`,
        baseProfileId: baseId,
        versionNumber: '1.0.0',
        name: `${initContract.displayName || initContract.name || 'Custom Device'} (Initial Profile)`,
        notes: 'Custom hardware profile created by user.',
        author: 'User',
        createdAt: new Date().toISOString(),
        isFactory: false,
        isDraft: false,
        isConsolidated: true,
        isCustom: true,
        contract: initContract
      });
    }

    return all;
  }

  static getActiveDraft(baseId, factoryContract = null) {
    const versions = this.getVersions(baseId, factoryContract);
    return versions.find(v => v.isDraft) || null;
  }

  static saveUserVersion(baseId, newVersion) {
    const key = this.getStorageKey(baseId);
    let stored = [];
    try {
      const existing = localStorage.getItem(key);
      if (existing) stored = JSON.parse(existing);
    } catch (_) {}

    const idx = stored.findIndex(v => v.id === newVersion.id);
    if (idx >= 0) stored[idx] = newVersion;
    else stored.push(newVersion);

    try {
      localStorage.setItem(key, JSON.stringify(stored));
      return true;
    } catch (e) {
      console.error('[ContractVersionStore] Failed to save version:', e);
      return false;
    }
  }

  static deleteUserVersion(baseId, versionId) {
    const key = this.getStorageKey(baseId);
    let stored = [];
    try {
      const existing = localStorage.getItem(key);
      if (existing) stored = JSON.parse(existing);
    } catch (_) {}

    const filtered = stored.filter(v => v.id !== versionId);
    try {
      localStorage.setItem(key, JSON.stringify(filtered));
      return true;
    } catch (_) {
      return false;
    }
  }

  static resetToFactory(baseId) {
    const key = this.getStorageKey(baseId);
    try {
      localStorage.removeItem(key);
      return true;
    } catch (_) {
      return false;
    }
  }

  static getBaselineContract(baseId, factoryContract = null) {
    const isRealFactory = !!(factoryContract && !baseId.startsWith('custom_') && factoryContract.isFactory !== false);
    if (isRealFactory) return JSON.parse(JSON.stringify(factoryContract));
    const versions = this.getVersions(baseId, null);
    const firstConsolidated = versions.find(v => !v.isDraft && v.isConsolidated);
    if (firstConsolidated && firstConsolidated.contract) {
      return JSON.parse(JSON.stringify(firstConsolidated.contract));
    }
    return versions[0]?.contract ? JSON.parse(JSON.stringify(versions[0].contract)) : {};
  }
}
