// The English | اردو switch used in both shells. It is a real segmented control:
// two buttons with aria-pressed, bound once by the click handler in main.js.
import { LANGUAGES, getLanguage, t } from '../services/language.js';
import { esc } from '../utils/dom.js';

export function languageSwitcher(cls = '') {
  const active = getLanguage();
  return `<div class="lang-wrap ${cls}"><div class="lang-switch" role="group" aria-label="${esc(t('language.label'))}">
    ${LANGUAGES.map((item) => {
      const on = item.code === active;
      return `<button type="button" class="lang-btn${on ? ' is-on' : ''}" data-set-lang="${item.code}"
        aria-pressed="${on}" lang="${item.code}" dir="${item.dir}">${esc(item.nativeLabel)}</button>`;
    }).join('')}
  </div></div>`;
}
