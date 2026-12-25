/**
 * General & Typology tab renderer for ContractInspectorModal.
 */

import { CANONICAL_DEVICE_TYPES } from './contractSchemaValidator.js';
import { escapeHtml, renderDiffMarker } from './contractDiffEngine.js';

export function renderGeneralTab(ctx, isReadOnly, diffs) {
  const { currentContract, showDiffs } = ctx;
  const disabledAttr = isReadOnly ? 'disabled' : '';
  const diffMark = (field) => renderDiffMarker(showDiffs, diffs, field);
  const gallery = Array.isArray(currentContract.gallery) && currentContract.gallery.length > 0
    ? currentContract.gallery
    : [currentContract.modelImage || currentContract.image || 'models/desktop_black.webp'];
  const activeImg = currentContract.modelImage || currentContract.image || gallery[0];

  return `
    <div style="display:flex; flex-direction:column; gap:12px;">
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
        <div>
          <label style="font-size:10.5px; font-weight:700; color:var(--color-text-muted); display:flex; align-items:center; margin-bottom:4px; text-transform:uppercase;">
            <span>Commercial Display Name</span>
            ${diffMark('displayName')}
          </label>
          <input id="inpDisplayName" type="text" class="soundid-modal-input" value="${escapeHtml(currentContract.displayName || currentContract.name || '')}" ${disabledAttr} placeholder="e.g. BOSS DS-1 Distortion" />
        </div>
        <div>
          <label style="font-size:10.5px; font-weight:700; color:var(--color-text-muted); display:block; margin-bottom:4px; text-transform:uppercase;">Canonical Identifier (ID)</label>
          <input id="inpId" type="text" class="soundid-modal-input" value="${escapeHtml(currentContract.id || '')}" disabled placeholder="e.g. boss_ds1_distortion" style="opacity:0.75; font-family:var(--font-mono, monospace);" />
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
        <div>
          <label style="font-size:10.5px; font-weight:700; color:var(--color-text-muted); display:flex; align-items:center; margin-bottom:4px; text-transform:uppercase;">
            <span>Normative Typology (deviceType)</span>
            ${diffMark('deviceType')}
          </label>
          <select id="selDeviceType" class="abd-select" style="width:100%; font-size:11.5px;" ${disabledAttr}>
            ${CANONICAL_DEVICE_TYPES.map(dt => `
              <option value="${dt}" ${(currentContract.deviceType === dt) ? 'selected' : ''}>${dt}</option>
            `).join('')}
          </select>
        </div>
        <div>
          <label style="font-size:10.5px; font-weight:700; color:var(--color-text-muted); display:flex; align-items:center; margin-bottom:4px; text-transform:uppercase;">
            <span>Manufacturer / Brand</span>
            ${diffMark('brand')}
          </label>
          <input id="inpBrand" type="text" class="soundid-modal-input" value="${escapeHtml(currentContract.brand || currentContract.category || '')}" ${disabledAttr} placeholder="e.g. BOSS, Roland, Custom DIY" />
        </div>
      </div>

      <div>
        <label style="font-size:10.5px; font-weight:700; color:var(--color-text-muted); display:flex; align-items:center; margin-bottom:4px; text-transform:uppercase;">
          <span>Circuit &amp; Architecture Technical Description</span>
          ${diffMark('description')}
        </label>
        <textarea id="inpDescription" class="soundid-modal-input" rows="2" ${disabledAttr} placeholder="Description of analog filter topology, clipping diodes, discrete VCA...">${escapeHtml(currentContract.description || currentContract.details || '')}</textarea>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
        <div>
          <label style="font-size:10.5px; font-weight:700; color:var(--color-text-muted); display:flex; align-items:center; margin-bottom:4px; text-transform:uppercase;">
            <span>Signal Routing Guide (Routing Notes)</span>
            ${diffMark('routingNotes')}
          </label>
          <input id="inpRoutingNotes" type="text" class="soundid-modal-input" value="${escapeHtml(currentContract.routingNotes || (currentContract.routingGuide && currentContract.routingGuide.notes) || '')}" ${disabledAttr} placeholder="e.g. DAC Out 1 -> Pedal In -> Out -> ADC In 1" />
        </div>
        <div>
          <label style="font-size:10.5px; font-weight:700; color:var(--color-text-muted); display:flex; align-items:center; margin-bottom:4px; text-transform:uppercase;">
            <span>Automation Control Protocol</span>
            ${diffMark('protocol')}
          </label>
          <input id="inpProtocol" type="text" class="soundid-modal-input" value="${escapeHtml(currentContract.protocol || '')}" ${disabledAttr} placeholder="e.g. Manual Potentiometers (Drive / Tone / Level)" />
        </div>
      </div>

      <div style="padding:8px 12px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:6px; display:flex; align-items:center; justify-content:space-between;">
        <div>
          <span style="font-size:11px; font-weight:700; color:var(--color-text-main); display:block;">MIDI Control Automation Reception</span>
          <span style="font-size:9.5px; color:var(--color-text-dim);">Enable if this hardware receives automated parameter changes via MIDI CC, SysEx, or NRPN.</span>
        </div>
        <label style="display:flex; align-items:center; gap:6px; cursor:${isReadOnly ? 'default' : 'pointer'};">
          <input id="chkContractMidi" type="checkbox" ${currentContract.midi ? 'checked' : ''} ${disabledAttr} style="cursor:pointer;" />
          <span style="font-size:11px; font-weight:700; color:var(--color-text-main);">Target receives MIDI Automation</span>
        </label>
      </div>

      <div style="padding:10px 12px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:6px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:8px;">
          <div>
            <span style="font-size:10.5px; font-weight:800; color:var(--color-text-main); text-transform:uppercase;">Device Artwork &amp; Photo Gallery</span>
            <span style="font-size:9.5px; color:var(--color-text-dim); display:block;">Click any photo to select as the primary device cover.</span>
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            <input type="file" id="fileUploadGalleryImage" multiple accept="image/png,image/jpeg,image/webp" style="display:none;" />
            <button id="btnUploadGalleryImage" type="button" class="btn btn-outline btn-sm" style="font-size:10px; font-weight:700; padding:4px 10px; color:var(--color-accent); border-color:var(--color-accent); display:flex; align-items:center; gap:5px;" title="Upload one or more photos to this hardware gallery">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>+ Add Images...</span>
            </button>
          </div>
        </div>

        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;" id="galleryThumbnailsGrid">
          ${gallery.map((img, idx) => {
            const isSelected = (img === activeImg);
            return `
              <div class="gallery-thumb-item" data-img-idx="${idx}" style="position:relative; width:88px; height:64px; background:var(--color-bg-base); border-radius:6px; border:2px solid ${isSelected ? 'var(--color-accent)' : 'var(--color-panel-border)'}; cursor:pointer; overflow:hidden; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 6px rgba(0,0,0,0.25);" title="Set as primary cover photo">
                <img src="${escapeHtml(img)}" alt="Target Photo" style="max-width:100%; max-height:100%; object-fit:contain;" />
                ${isSelected ? '<span class="badge badge-accent badge-xs" style="position:absolute; bottom:2px; left:2px; font-size:7.5px; font-weight:800; padding:0 3px;">COVER</span>' : ''}
                <button type="button" class="btn-delete-gallery-img" data-img-idx="${idx}" style="position:absolute; top:2px; right:2px; width:17px; height:17px; border-radius:50%; background:rgba(0,0,0,0.72); color:#fff; border:1px solid rgba(255,255,255,0.3); font-size:9.5px; line-height:1; display:flex; align-items:center; justify-content:center; cursor:pointer;" title="Remove this photo from gallery">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
              </div>
            `;
          }).join('')}
          <div id="btnAddGalleryImageSlot" style="width:88px; height:64px; border:2px dashed var(--color-panel-border); border-radius:6px; display:flex; flex-direction:column; align-items:center; justify-content:center; cursor:pointer; color:var(--color-text-dim); gap:3px; background:rgba(255,255,255,0.02); transition:border-color 0.15s ease;" title="Upload one or more photos">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            <span style="font-size:9px; font-weight:700;">+ Add Image</span>
          </div>
        </div>
      </div>
    </div>
  `;
}
