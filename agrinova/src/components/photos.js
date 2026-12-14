// Real photo upload field: drag-and-drop, previews, progress, cover choice,
// replace and remove. Files are validated and resized in the browser, then sent
// to POST /uploads/images. The server re-encodes them to WebP and returns a URL,
// which is what the form (and the database record) keeps.
import { esc } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { MAX_PHOTOS, PHOTO_TYPES, photosFrom } from '../utils/photos.js';
import { request } from '../services/api.js';
import { mountModal } from './modal.js';
import { t } from '../services/language.js';

const MAX_EDGE = 1000;
const QUALITY = 0.72;
const MAX_SOURCE_BYTES = 12 * 1024 * 1024;
const ALLOWED_EXT = /\.(jpe?g|png|webp)$/i;

const thumbHtml = (src, index = 0) => `
  <figure class="photo-thumb" data-photo-thumb>
    <img src="${esc(src)}" alt="${esc(t('Uploaded photo {n}', { n: index + 1 }))}" loading="lazy" />
    <input type="hidden" name="photos" value="${esc(src)}" data-photo-value />
    <span class="photo-cover-badge" data-photo-cover-badge>${esc(t('Cover'))}</span>
    <div class="photo-thumb-actions">
      <button type="button" class="photo-act" data-photo-cover title="${esc(t('Use as cover photo'))}" aria-label="${esc(t('Use as cover photo'))}">${icon('star', 'w-3.5 h-3.5')}</button>
      <button type="button" class="photo-act" data-photo-replace title="${esc(t('Replace this photo'))}" aria-label="${esc(t('Replace this photo'))}">${icon('refresh', 'w-3.5 h-3.5')}</button>
      <button type="button" class="photo-act is-danger" data-photo-remove title="${esc(t('Remove this photo'))}" aria-label="${esc(t('Remove this photo'))}">${icon('x', 'w-3.5 h-3.5')}</button>
    </div>
  </figure>`;

export function photoField({ photos = [], label = t('Photos'), help = '', max = MAX_PHOTOS } = {}) {
  const list = photosFrom(photos);
  return `
  <div class="field photo-field" data-photo-field data-max="${max}">
    <div class="photo-field-head">
      <span class="label" style="margin:0">${esc(label)}</span>
      <span class="photo-counter" data-photo-counter>${esc(t('{n} of {max}', { n: list.length, max }))}</span>
    </div>
    <div class="photo-upload">
      <div class="photo-previews" data-photo-previews>${list.map(thumbHtml).join('')}</div>
      <label class="photo-drop" data-photo-drop>
        <input type="file" accept="${PHOTO_TYPES.join(',')}" multiple data-photo-input />
        <span class="photo-drop-icon">${icon('upload', 'w-5 h-5')}</span>
        <span class="photo-drop-text">
          <strong>${esc(t('Drag photos here, or tap to choose'))}</strong>
          <small>${esc(t('JPG, PNG or WebP · up to {max} photos · 12 MB each', { max }))}</small>
        </span>
        <span class="photo-drop-btn">${esc(t('Choose photos'))}</span>
      </label>
      <input type="file" accept="${PHOTO_TYPES.join(',')}" class="hidden" data-photo-replace-input />
    </div>
    ${help ? `<div class="hint">${esc(help)}</div>` : ''}
    <div class="photo-msg is-ok hidden" data-photo-ok role="status"></div>
    <div class="photo-msg is-err hidden" data-photo-error role="alert"></div>
  </div>`;
}

// Validate, resize and upload one file. onProgress receives 0…1.
function readPhoto(file, onProgress = () => {}) {
  return new Promise((resolve, reject) => {
    const typeOk = PHOTO_TYPES.includes(file.type) || ALLOWED_EXT.test(file.name || '');
    if (!typeOk) {
      reject(new Error(`“${file.name}” is not a supported image. Use a JPG, PNG or WebP photo.`));
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      reject(new Error(`“${file.name}” is larger than 12 MB. Please choose a smaller photo.`));
      return;
    }
    if (!file.size) {
      reject(new Error(`“${file.name}” looks empty. Please choose another photo.`));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read “${file.name}”.`));
    reader.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.min(0.65, (event.loaded / event.total) * 0.65));
    };
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(`“${file.name}” could not be opened as an image.`));
      img.onload = () => {
        if (!img.width || !img.height) {
          reject(new Error(`“${file.name}” has no readable image data.`));
          return;
        }
        onProgress(0.8);
        try {
          const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          // White background keeps transparent PNGs looking right as JPEG.
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          // Re-encoding drops EXIF data and any executable payload in the file.
          canvas.toBlob(async (blob) => {
            if (!blob) { reject(new Error(`“${file.name}” could not be processed.`)); return; }
            try {
              onProgress(0.9);
              const form = new FormData();
              form.append('image', blob, `${(file.name || 'photo').replace(/\.[^.]+$/, '')}.jpg`);
              const uploaded = await request('/uploads/images', { method: 'POST', formData: form });
              if (!uploaded?.url) throw new Error('The server did not return an image link.');
              onProgress(1);
              resolve(uploaded.url);
            } catch (error) {
              reject(new Error(error.message || `“${file.name}” could not be uploaded.`));
            }
          }, 'image/jpeg', QUALITY);
        } catch {
          reject(new Error(`“${file.name}” could not be processed.`));
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function bindPhotoField(root) {
  root.querySelectorAll('[data-photo-field]').forEach((field) => {
    if (field.dataset.photoBound) return;
    field.dataset.photoBound = '1';

    const input = field.querySelector('[data-photo-input]');
    const replaceInput = field.querySelector('[data-photo-replace-input]');
    const grid = field.querySelector('[data-photo-previews]');
    const drop = field.querySelector('[data-photo-drop]');
    const okSlot = field.querySelector('[data-photo-ok]');
    const errorSlot = field.querySelector('[data-photo-error]');
    const counter = field.querySelector('[data-photo-counter]');
    const max = Number(field.dataset.max) || MAX_PHOTOS;
    let replaceTarget = null;
    let okTimer = null;

    const thumbs = () => [...grid.querySelectorAll('[data-photo-thumb]:not([data-photo-loading])')];
    const count = () => thumbs().length;

    const showError = (message = '') => {
      if (!errorSlot) return;
      errorSlot.textContent = message;
      errorSlot.classList.toggle('hidden', !message);
    };
    const showOk = (message) => {
      if (!okSlot) return;
      okSlot.textContent = message;
      okSlot.classList.remove('hidden');
      clearTimeout(okTimer);
      okTimer = setTimeout(() => okSlot.classList.add('hidden'), 3200);
    };

    const sync = () => {
      const list = thumbs();
      list.forEach((thumb, index) => {
        thumb.querySelector('[data-photo-cover-badge]')?.classList.toggle('hidden', index !== 0);
      });
      if (counter) counter.textContent = t('{n} of {max}', { n: list.length, max });
      const full = list.length >= max;
      drop?.classList.toggle('is-full', full);
      if (drop) drop.setAttribute('aria-disabled', full ? 'true' : 'false');
      field.classList.toggle('is-full', full);
    };

    // A loading tile shows the real upload progress of each photo.
    const addLoadingTile = () => {
      const tile = document.createElement('figure');
      tile.className = 'photo-thumb is-loading';
      tile.dataset.photoLoading = 'true';
      tile.innerHTML = `
        <div class="photo-progress"><span data-photo-bar></span></div>
        <small data-photo-pct>0%</small>`;
      grid.appendChild(tile);
      return {
        progress(value) {
          const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
          const bar = tile.querySelector('[data-photo-bar]');
          const label = tile.querySelector('[data-photo-pct]');
          if (bar) bar.style.width = `${pct}%`;
          if (label) label.textContent = `${pct}%`;
        },
        remove() { tile.remove(); },
      };
    };

    // Add files through the same path for picker, drag-and-drop and replace.
    async function addFiles(fileList) {
      showError('');
      const files = [...fileList];
      if (!files.length) return;
      const room = max - count();
      if (room <= 0) {
        showError(`You can add up to ${max} photos. Remove one first.`);
        return;
      }
      if (files.length > room) showError(`Only ${room} more photo${room === 1 ? '' : 's'} can be added.`);
      let added = 0;
      for (const file of files.slice(0, room)) {
        const tile = addLoadingTile();
        try {
          const dataUrl = await readPhoto(file, tile.progress);
          tile.remove();
          grid.insertAdjacentHTML('beforeend', thumbHtml(dataUrl, count()));
          added += 1;
          sync();
        } catch (error) {
          tile.remove();
          showError(error.message);
        }
      }
      sync();
      if (added) showOk(`${added} photo${added === 1 ? '' : 's'} added${count() > added ? '' : ' — the first one is your cover photo'}.`);
    }

    input?.addEventListener('change', async () => {
      // Copy the selection first: clearing the input empties its live FileList.
      const files = [...input.files];
      input.value = '';
      await addFiles(files);
    });

    // ---- drag and drop (desktop) ----
    if (drop) {
      ['dragenter', 'dragover'].forEach((type) => drop.addEventListener(type, (event) => {
        if (count() >= max) return;
        event.preventDefault();
        drop.classList.add('is-drag');
      }));
      ['dragleave', 'dragend'].forEach((type) => drop.addEventListener(type, () => drop.classList.remove('is-drag')));
      drop.addEventListener('drop', async (event) => {
        event.preventDefault();
        drop.classList.remove('is-drag');
        if (count() >= max) {
          showError(`You can add up to ${max} photos. Remove one first.`);
          return;
        }
        if (event.dataTransfer?.files?.length) await addFiles(event.dataTransfer.files);
      });
    }

    // ---- per-thumb actions ----
    field.addEventListener('click', (event) => {
      const remove = event.target.closest('[data-photo-remove]');
      if (remove) {
        event.preventDefault();
        remove.closest('[data-photo-thumb]')?.remove();
        showError('');
        showOk(t('Photo removed.'));
        sync();
        return;
      }
      const cover = event.target.closest('[data-photo-cover]');
      if (cover) {
        event.preventDefault();
        const thumb = cover.closest('[data-photo-thumb]');
        if (thumb && grid.firstElementChild !== thumb) {
          grid.prepend(thumb);
          showOk(t('Cover photo updated.'));
        }
        sync();
        return;
      }
      const replace = event.target.closest('[data-photo-replace]');
      if (replace) {
        event.preventDefault();
        replaceTarget = replace.closest('[data-photo-thumb]');
        replaceInput.value = '';
        replaceInput.click();
      }
    });

    replaceInput?.addEventListener('change', async () => {
      const file = replaceInput.files?.[0];
      const target = replaceTarget;
      replaceInput.value = '';
      if (!file || !target) return;
      showError('');
      target.classList.add('is-loading');
      try {
        const dataUrl = await readPhoto(file);
        const img = target.querySelector('img');
        const hidden = target.querySelector('[data-photo-value]');
        if (img) img.src = dataUrl;
        if (hidden) hidden.value = dataUrl;
        showOk(t('Photo replaced.'));
      } catch (error) {
        showError(error.message);
      } finally {
        target.classList.remove('is-loading');
        replaceTarget = null;
        sync();
      }
    });

    sync();
  });
}

// Read-only gallery dialog used by admin review and provider detail views.
export function openPhotoGallery({ title = t('Photos'), subtitle = '', photos = [], detailsHtml = '', actions = [] } = {}) {
  const list = photosFrom(photos);
  const { backdrop, close } = mountModal(`
    <div class="modal-head">
      <div><h2 class="card-title" style="font-size:17px" data-modal-title>${esc(title)}</h2>${subtitle ? `<p class="card-sub">${esc(subtitle)}</p>` : ''}</div>
      <button type="button" class="icon-btn" data-modal-close aria-label="${esc(t('Close photo gallery'))}">${icon('x')}</button>
    </div>
    <div class="modal-body">
      ${detailsHtml}
      ${list.length
        ? `<div class="gallery-main"><img src="${esc(list[0])}" alt="${esc(t('{title} — photo {n} of {total}', { title, n: 1, total: list.length }))}" data-gallery-main /></div>
           ${list.length > 1 ? `<div class="photo-strip" data-gallery-strip role="group" aria-label="${esc(t('Choose a photo'))}">${list.map((src, i) => `<button type="button" class="${i === 0 ? 'active' : ''}" data-gallery-src="${esc(src)}" aria-label="${esc(t('Show photo {n} of {total}', { n: i + 1, total: list.length }))}" aria-current="${i === 0 ? 'true' : 'false'}"><img src="${esc(src)}" alt="" loading="lazy" decoding="async" /></button>`).join('')}</div>` : ''}`
        : `<div class="gallery-empty">${icon('upload', 'w-5 h-5')} <span>${esc(t('No photos were uploaded for this record.'))}</span></div>`}
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn-ghost" data-modal-close>${esc(t('Close'))}</button>
      ${actions.map((a, i) => `<button type="button" class="btn ${a.tone === 'danger' ? 'btn-danger' : a.tone === 'primary' ? 'btn-primary' : 'btn-outline'}" data-gallery-action="${i}">${esc(a.label)}</button>`).join('')}
    </div>`, { wide: true });

  backdrop.addEventListener('click', (event) => {
    const thumb = event.target.closest('[data-gallery-src]');
    if (thumb) {
      const main = backdrop.querySelector('[data-gallery-main]');
      if (main) {
        main.src = thumb.dataset.gallerySrc;
        const index = [...backdrop.querySelectorAll('[data-gallery-src]')].indexOf(thumb);
        main.alt = `${title} — photo ${index + 1} of ${list.length}`;
      }
      backdrop.querySelectorAll('[data-gallery-src]').forEach((el) => {
        el.classList.toggle('active', el === thumb);
        el.setAttribute('aria-current', el === thumb ? 'true' : 'false');
      });
      return;
    }
    const action = event.target.closest('[data-gallery-action]');
    if (action) {
      const spec = actions[Number(action.dataset.galleryAction)];
      if (spec?.onClick) spec.onClick(close);
    }
  });

  return { close, element: backdrop };
}
