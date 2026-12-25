/**
 * Cabling, lifecycle, controls, and raw JSON events for ContractInspectorModal.
 */

import { showModalAlert } from '../SoundIdModal.js';
import { syncFormToContract } from './contractFormSync.js';
import { attachMidiDrafterEvents } from './contractMidiDrafterEvents.js';

export function attachSpecAndDrafterEvents(ctx) {
  const { overlay } = ctx;

  overlay.querySelector('#btnAddCablingStep')?.addEventListener('click', () => {
    syncFormToContract(ctx);
    if (!Array.isArray(ctx.currentContract.cablingSteps)) ctx.currentContract.cablingSteps = [];
    ctx.currentContract.cablingSteps.push('New physical wiring verification step...');
    ctx.render();
  });

  overlay.querySelectorAll('.btn-delete-cabling-step').forEach(btn => {
    btn.addEventListener('click', (e) => {
      syncFormToContract(ctx);
      const idx = parseInt(e.currentTarget.getAttribute('data-step-idx'), 10);
      if (Array.isArray(ctx.currentContract.cablingSteps)) {
        ctx.currentContract.cablingSteps.splice(idx, 1);
        ctx.render();
      }
    });
  });

  overlay.querySelector('#btnAddLifecycleAction')?.addEventListener('click', () => {
    syncFormToContract(ctx);
    if (!ctx.currentContract.lifecycle) ctx.currentContract.lifecycle = {};
    if (!Array.isArray(ctx.currentContract.lifecycle.preSessionSetup)) ctx.currentContract.lifecycle.preSessionSetup = [];
    ctx.currentContract.lifecycle.preSessionSetup.push({
      description: 'New baseline initialization action',
      method: 'MIDI_CC',
      channel: 1,
      cc: 74,
      normalizedValue: 0.5,
      settlingDelayMs: 50
    });
    ctx.render();
  });

  overlay.querySelectorAll('.btn-delete-lifecycle-action').forEach(btn => {
    btn.addEventListener('click', (e) => {
      syncFormToContract(ctx);
      const idx = parseInt(e.currentTarget.getAttribute('data-action-idx'), 10);
      if (ctx.currentContract.lifecycle?.preSessionSetup) {
        ctx.currentContract.lifecycle.preSessionSetup.splice(idx, 1);
        ctx.render();
      }
    });
  });

  overlay.querySelector('#btnAddControl')?.addEventListener('click', () => {
    syncFormToContract(ctx);
    if (!Array.isArray(ctx.currentContract.controls)) ctx.currentContract.controls = [];
    ctx.currentContract.controls.push({ name: 'New Control', type: 'Knob', defaultVal: 0.5, unit: '%' });
    ctx.render();
  });

  overlay.querySelectorAll('.btn-confirm-control-hil').forEach(btn => {
    btn.addEventListener('click', (e) => {
      syncFormToContract(ctx);
      const idx = parseInt(e.currentTarget.getAttribute('data-ctrl-idx'), 10);
      if (Array.isArray(ctx.currentContract.controls) && ctx.currentContract.controls[idx]) {
        ctx.currentContract.controls[idx].provenance = 'UserConfirmed';
        ctx.onToast(`Control "${ctx.currentContract.controls[idx].name}" promovido a UserConfirmed.`, 'success');
        ctx.render();
      }
    });
  });

  attachMidiDrafterEvents(ctx);

  overlay.querySelectorAll('.btn-delete-control').forEach(btn => {
    btn.addEventListener('click', (e) => {
      syncFormToContract(ctx);
      const idx = parseInt(e.currentTarget.getAttribute('data-ctrl-idx'), 10);
      if (Array.isArray(ctx.currentContract.controls)) {
        ctx.currentContract.controls.splice(idx, 1);
        ctx.render();
      }
    });
  });

  overlay.querySelector('#btnFormatJson')?.addEventListener('click', () => {
    const txt = overlay.querySelector('#txtRawJson');
    if (txt) {
      try {
        const parsed = JSON.parse(txt.value);
        txt.value = JSON.stringify(parsed, null, 2);
        ctx.currentContract = parsed;
      } catch (err) {
        showModalAlert({ title: 'JSON Syntax Error', message: 'Invalid JSON:\n' + err.message, type: 'error' });
      }
    }
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeModal();
  });
}
