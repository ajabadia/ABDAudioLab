/**
 * Gallery photo selection, deletion, and WebP upload events.
 */

import { showModalConfirm } from '../SoundIdModal.js';
import { optimizeImageToWebP } from './contractImageOptimizer.js';
import { ensureEditableDraft } from './contractDraftHelpers.js';

export function attachGalleryEvents(ctx) {
  const { overlay } = ctx;

  overlay.querySelectorAll('.gallery-thumb-item').forEach(thumb => {
    thumb.addEventListener('click', async (e) => {
      if (e.target.classList.contains('btn-delete-gallery-img')) return;
      const idx = parseInt(thumb.getAttribute('data-img-idx'), 10);
      if (Array.isArray(ctx.currentContract.gallery) && ctx.currentContract.gallery[idx]) {
        const selectedImg = ctx.currentContract.gallery[idx];
        if (ctx.currentContract.modelImage === selectedImg && ctx.currentContract.image === selectedImg) return;

        const ok = await ensureEditableDraft(
          ctx,
          'Start Working Draft to Set Cover',
          'The active version is an immutable contract. To change the primary cover photo, a working draft will be created.\n\nStart working draft and set cover now?'
        );
        if (!ok) return;

        ctx.currentContract.modelImage = selectedImg;
        ctx.currentContract.image = selectedImg;
        ctx.onToast('Primary cover photo updated.', 'info');
        ctx.render();
      }
    });
  });

  overlay.querySelectorAll('.btn-delete-gallery-img').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const ok = await ensureEditableDraft(
        ctx,
        'Start Working Draft to Remove Photo',
        'The active version is an immutable contract. To remove photos from this profile, a working draft will be created.\n\nStart working draft now?'
      );
      if (!ok) return;

      const idx = parseInt(btn.getAttribute('data-img-idx'), 10);
      const targetImg = ctx.currentContract.gallery && ctx.currentContract.gallery[idx];
      if (!targetImg) return;

      const isFactoryAsset = typeof targetImg === 'string' && (targetImg.startsWith('models/') || targetImg.startsWith('interfaces/'));
      const confirmed = await showModalConfirm({
        title: 'Remove Photo from Gallery',
        message: isFactoryAsset
          ? 'This photo is a packaged factory system asset. It will be removed logically from this device profile gallery, while the original system file remains protected on disk.\n\nRemove from this profile?'
          : 'Remove this photo from the device gallery? It will be unlinked from the contract profile and JSON definition.',
        type: 'warning',
        confirmText: 'Remove Photo',
        cancelText: 'Cancel',
        danger: true
      });

      if (confirmed) {
        ctx.currentContract.gallery.splice(idx, 1);
        if (ctx.currentContract.modelImage === targetImg || ctx.currentContract.image === targetImg) {
          const nextCover = ctx.currentContract.gallery[0] || '';
          ctx.currentContract.modelImage = nextCover;
          ctx.currentContract.image = nextCover;
        }
        ctx.onToast('Photo removed from gallery.', 'info');
        ctx.render();
      }
    });
  });

  const triggerAddImages = async () => {
    const ok = await ensureEditableDraft(
      ctx,
      'Start Working Draft to Add Photos',
      'The active version is an immutable contract. To add custom photos and customize this equipment profile, a working draft will be created.\n\nStart working draft and select photos now?'
    );
    if (!ok) return;
    overlay.querySelector('#fileUploadGalleryImage')?.click();
  };

  overlay.querySelector('#btnUploadGalleryImage')?.addEventListener('click', triggerAddImages);
  overlay.querySelector('#btnAddGalleryImageSlot')?.addEventListener('click', triggerAddImages);

  const fileUploadInput = overlay.querySelector('#fileUploadGalleryImage');
  if (fileUploadInput) {
    fileUploadInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;
      if (!Array.isArray(ctx.currentContract.gallery)) ctx.currentContract.gallery = [];

      let addedCount = 0;
      let skippedCount = 0;

      for (const file of files) {
        try {
          const result = await optimizeImageToWebP(file);
          if (result && result.dataUrl) {
            const alreadyExists = ctx.currentContract.gallery.some(img =>
              typeof img === 'string'
                ? (img === result.dataUrl || img.includes(result.shortHash))
                : img?.sha256 === result.sha256
            );
            if (alreadyExists) { skippedCount++; continue; }
            ctx.currentContract.gallery.push(result.dataUrl);
            addedCount++;
            if (!ctx.currentContract.modelImage || !ctx.currentContract.image) {
              ctx.currentContract.modelImage = result.dataUrl;
              ctx.currentContract.image = result.dataUrl;
            }
          }
        } catch (err) {
          console.error('[Gallery] Failed to optimize image:', file.name, err);
        }
      }

      e.target.value = '';
      if (addedCount > 0) {
        const skippedMsg = skippedCount > 0 ? ` (${skippedCount} duplicates skipped by SHA-256)` : '';
        ctx.onToast(`${addedCount} photo(s) converted to WebP & added${skippedMsg}.`, 'success');
      } else if (skippedCount > 0) {
        ctx.onToast('Selected photo(s) already exist in gallery (deduplicated by SHA-256).', 'info');
      }
      ctx.render();
    });
  }
}
