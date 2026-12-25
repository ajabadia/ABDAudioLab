/**
 * Grey-Box MIDI table drafter events (deterministic + optional AI extraction).
 */

import { LocalLlmClient, CloudByokClient, parseJsonObjectSafe } from '@abdsynths/shared/ai';
import { loadLabAiConfig } from '../../ai/labAiConfig.js';
import { parseMidiTableRowsDeterministic } from './contractMidiParser.js';
import { syncFormToContract } from './contractFormSync.js';

export function attachMidiDrafterEvents(ctx) {
  const { overlay } = ctx;

  overlay.querySelector('#btnToggleMidiDrafter')?.addEventListener('click', () => {
    syncFormToContract(ctx);
    ctx.showMidiDrafter = !ctx.showMidiDrafter;
    ctx.render();
  });

  const appendInferredControls = (items, sourceLabel) => {
    if (!Array.isArray(ctx.currentContract.controls)) ctx.currentContract.controls = [];
    const existing = new Set(ctx.currentContract.controls.map(c => String(c.name || '').toLowerCase()));
    let added = 0;
    for (const item of items) {
      if (!item || !item.name) continue;
      const cleanName = String(item.name).trim().slice(0, 48);
      if (!cleanName || existing.has(cleanName.toLowerCase())) continue;
      existing.add(cleanName.toLowerCase());
      const ctrl = {
        name: cleanName,
        type: (item.type === 'Switch' || item.type === 'Slider') ? item.type : 'Knob',
        defaultVal: (typeof item.defaultVal === 'number' && item.defaultVal >= 0 && item.defaultVal <= 1) ? item.defaultVal : 0.5,
        unit: String(item.unit || (item.type === 'Switch' ? 'bool' : '%')).slice(0, 12),
        provenance: 'Inferred'
      };
      if (typeof item.midiCc === 'number' && item.midiCc >= 0 && item.midiCc <= 127) ctrl.midiCc = Math.round(item.midiCc);
      if (item.nrpn) ctrl.nrpn = String(item.nrpn);
      ctx.currentContract.controls.push(ctrl);
      added++;
    }
    ctx.midiDrafterStatusMsg = added > 0
      ? `${sourceLabel}: anadidos ${added} control(es) con provenance="Inferred".`
      : `${sourceLabel}: no se detectaron controles nuevos en el texto pegado.`;
  };

  overlay.querySelector('#btnExtractMidiDeterministic')?.addEventListener('click', () => {
    syncFormToContract(ctx);
    const txtEl = overlay.querySelector('#txtMidiManualPaste');
    ctx.midiDrafterDraftText = txtEl ? txtEl.value : '';
    appendInferredControls(parseMidiTableRowsDeterministic(ctx.midiDrafterDraftText), 'Extractor Determinista');
    ctx.render();
  });

  overlay.querySelector('#btnExtractMidiAi')?.addEventListener('click', async () => {
    syncFormToContract(ctx);
    const txtEl = overlay.querySelector('#txtMidiManualPaste');
    ctx.midiDrafterDraftText = txtEl ? txtEl.value : '';
    if (!ctx.midiDrafterDraftText.trim()) {
      ctx.midiDrafterStatusMsg = 'Pega primero filas o fragmentos de la tabla MIDI del manual.';
      ctx.render();
      return;
    }

    const cfg = loadLabAiConfig();
    const tier = cfg?.enabled ? (cfg?.tasks?.contractDrafter || 'deterministic') : 'deterministic';
    if (tier === 'deterministic') {
      appendInferredControls(parseMidiTableRowsDeterministic(ctx.midiDrafterDraftText), 'Modo Determinista activo (sin LLM)');
      ctx.render();
      return;
    }

    const statusEl = overlay.querySelector('#midiDrafterStatus');
    if (statusEl) statusEl.textContent = 'Consultando motor IA en modo borrador Inferred...';
    try {
      const client = tier === 'local-llm' ? new LocalLlmClient() : new CloudByokClient();
      const prompt = `Extrae los controles hardware de esta tabla MIDI y responde SOLO JSON estricto con esquema {"controls":[{"name":"string","type":"Knob|Slider|Switch","defaultVal":0.5,"unit":"%","midiCc":74}]}:\n\n${ctx.midiDrafterDraftText.slice(0, 6000)}`;
      const res = await client.generateText(prompt, {
        systemPrompt: 'Eres un parser tecnico estricto de tablas MIDI/SysEx para hardware musical. Devuelve JSON valido sin explicaciones.',
        jsonMode: true,
        temperature: 0.1
      });
      const parsedObj = parseJsonObjectSafe(res?.text || '');
      const items = Array.isArray(parsedObj?.controls) ? parsedObj.controls : [];
      if (items.length > 0) {
        appendInferredControls(items, tier === 'local-llm' ? 'IA Local' : 'IA Cloud BYOK');
      } else {
        appendInferredControls(parseMidiTableRowsDeterministic(ctx.midiDrafterDraftText), 'Fallback Determinista (JSON vacio)');
      }
    } catch (err) {
      appendInferredControls(
        parseMidiTableRowsDeterministic(ctx.midiDrafterDraftText),
        `IA no disponible (${err?.message || 'error'}), aplicado extractor determinista`
      );
    }
    ctx.render();
  });
}
