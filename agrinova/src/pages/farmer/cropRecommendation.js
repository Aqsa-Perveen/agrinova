// Crop advisor: rule-based demo engine with an explained score and history.
import { pageHeader, sectionCard, emptyState, progressBar, banner } from '../../components/ui.js';
import { inputField, selectField, provinceDistrictFields } from '../../components/forms.js';
import { chartBox, radarChart } from '../../components/charts.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { PHOTOS, SOIL_TYPES, SEASONS, WATER_LEVELS, cropImage } from '../../config/constants.js';
import { getRecommendation, historyForFarmer } from '../../services/recommendationService.js';
import { getUser } from '../../services/userService.js';

let result = null;
let history = [];

export async function render({ user }) {
  const [profile] = await Promise.all([getUser(user.id)]);
  history = await historyForFarmer(user.id);
  const last = history[0];
  if (last && !result) result = null; // history is shown separately; result appears after a run

  return `
  ${pageHeader({
    eyebrow: 'Growing',
    title: 'Crop advisor',
    subtitle: 'Tell AgriNova about your soil, water and weather. The advisor compares your inputs with reference ranges for nine Pakistani crops and explains every factor.',
    photo: PHOTOS.page.cropAdvisor,
    actionsHtml: `<a class="btn btn-gold" href="/farmer/harvests">${icon('wheat')} My harvests</a>
      <a class="btn btn-light" href="/farmer/calculator">${icon('scale')} Sell or store</a>`,
    stats: [
      { label: 'Crops modelled', value: 9 },
      { label: 'Factors checked', value: 9 },
      { label: 'Past runs', value: history.length },
      { label: 'Engine', value: 'Rules' },
    ],
  })}

  <div class="mt-5">${banner({
    tone: 'amber', iconName: 'flask',
    title: 'Demonstration engine — not a trained machine-learning model',
    text: 'Scores come from published soil, water and climate ranges. Treat them as a starting point for your own judgement, not a guarantee.',
  })}</div>

  <div class="grid gap-5 mt-5 lg:grid-cols-[1.05fr_1.35fr]">
    ${sectionCard({
      title: 'Your field and weather',
      subtitle: 'Typical values for your area work well',
      bodyHtml: `
        <form id="reco-form" novalidate>
          ${provinceDistrictFields({ province: profile.province || 'Punjab', district: profile.district || '' })}
          <div class="grid gap-x-4 sm:grid-cols-2 mt-4">
            ${selectField({ name: 'soilType', label: 'Soil type', options: SOIL_TYPES, value: profile.soilType || 'Loam', required: true })}
            ${selectField({ name: 'water', label: 'Water availability', options: WATER_LEVELS, value: 'Medium', required: true })}
            ${selectField({ name: 'season', label: 'Season', options: SEASONS, value: SEASONS[0], required: true })}
            ${inputField({ name: 'ph', label: 'Soil pH', type: 'number', value: 7, step: '0.1', min: 0, max: 14, required: true })}
            ${inputField({ name: 'temperature', label: 'Average temperature (°C)', type: 'number', value: 20, step: '1', required: true })}
            ${inputField({ name: 'humidity', label: 'Humidity (%)', type: 'number', value: 55, step: '1', min: 0, max: 100, required: true })}
            ${inputField({ name: 'rainfall', label: 'Seasonal rainfall (mm)', type: 'number', value: 450, step: '10', min: 0, required: true })}
          </div>
          <div class="grid gap-x-4 sm:grid-cols-3">
            ${inputField({ name: 'nitrogen', label: 'Nitrogen (kg/ha)', type: 'number', value: 90, min: 0 })}
            ${inputField({ name: 'phosphorus', label: 'Phosphorus (kg/ha)', type: 'number', value: 45, min: 0 })}
            ${inputField({ name: 'potassium', label: 'Potassium (kg/ha)', type: 'number', value: 45, min: 0 })}
          </div>
          <div class="err hidden" data-form-error role="alert"></div>
          <button class="btn btn-primary w-full mt-2" type="submit">${icon('sprout')} Recommend a crop</button>
        </form>`,
    })}

    <div id="reco-result">
      ${result ? '' : sectionCard({
        title: 'Recommendation',
        bodyHtml: emptyState({ icon: 'sprout', title: 'No recommendation yet', text: 'Fill in your field details and press “Recommend a crop”.' }),
      })}
    </div>
  </div>

  ${sectionCard({
    title: 'Past recommendations',
    subtitle: 'Every run is saved to your account',
    padded: false,
    bodyHtml: history.length ? `<div class="divide-y divide-[#F0F2EC]">${history.slice(0, 6).map((h) => `
      <div class="flex items-center gap-3 px-4 py-3">
        <img src="${cropImage(h.recommended.crop)}" alt="" class="w-11 h-11 rounded-lg object-cover" loading="lazy" />
        <div class="min-w-0 flex-1">
          <div class="text-[13px] font-bold text-forest">${esc(h.recommended.crop)} <span class="text-[11px] font-medium text-stone-400">· score ${esc(h.recommended.score)}%</span></div>
          <div class="text-[11px] text-stone-500">${esc(h.input.soilType)} soil · pH ${esc(h.input.ph)} · ${esc(h.input.season)}</div>
        </div>
        <div class="text-[11px] text-stone-400">${esc(formatDate(h.createdAt))}</div>
      </div>`).join('')}</div>` : emptyState({ icon: 'clock', title: 'No history yet', text: 'Your saved recommendations will appear here.' }),
    })}
  `;
}

function resultHtml(res) {
  return `
  <div class="space-y-5">
    <section class="card overflow-hidden reveal in">
      <div class="relative" style="height:170px">
        <img src="${cropImage(res.recommended.crop)}" alt="${esc(res.recommended.crop)}" class="w-full h-full object-cover" loading="lazy" decoding="async" />
        <div class="absolute inset-0" style="background:linear-gradient(to top,rgba(9,34,23,.9),transparent 65%)"></div>
        <div class="absolute inset-x-4 bottom-3 text-white">
          <div class="text-[11px] uppercase tracking-[.16em] text-[#A8F06A] font-bold">Best match</div>
          <div class="text-[26px] font-extrabold leading-tight">${esc(res.recommended.crop)}</div>
        </div>
        <div class="absolute right-4 top-4 rounded-xl bg-white/95 px-3 py-1.5 text-center">
          <div class="text-[20px] font-extrabold text-forest leading-none">${esc(res.recommended.score)}%</div>
          <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">suitability</div>
        </div>
      </div>
      <div class="card-body">
        <div class="flex flex-wrap gap-2 mb-4">
          ${res.alternatives.map((a) => `<span class="badge badge-stone">${esc(a.crop)} · ${esc(a.score)}%</span>`).join('')}
        </div>
        <div class="space-y-2.5">
          ${res.recommended.factors.map((f) => `
            <div>
              <div class="flex justify-between text-[12px] mb-1"><span class="font-semibold text-forest">${esc(f.label)}</span><span class="text-stone-500">${esc(f.detail)}</span></div>
              ${progressBar(f.score, 100, f.score >= 70 ? 'green' : f.score >= 40 ? 'gold' : 'red')}
            </div>`).join('')}
        </div>
        <div class="mt-4 rounded-xl bg-[#F8FAF5] border border-[#EDF0E7] px-3 py-2 text-[12px] text-stone-600 leading-relaxed">
          ${icon('info', 'w-3.5 h-3.5 inline')} ${esc(res.engine.note)}
        </div>
        <a class="btn btn-primary w-full mt-3" href="/farmer/harvests">${icon('plus')} Plan this harvest</a>
      </div>
    </section>
    ${sectionCard({ title: 'Factor profile', bodyHtml: chartBox('reco-radar', { height: 'h-56', label: 'Crop suitability factors' }) })}
  </div>`;
}

export function mount({ root, user, refresh }) {
  const form = root.querySelector('#reco-form');
  const target = root.querySelector('#reco-result');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form).entries());
    const button = form.querySelector('button[type="submit"]');
    const original = button.innerHTML;
    const errorBox = form.querySelector('[data-form-error]');
    errorBox.classList.add('hidden');
    button.disabled = true;
    button.innerHTML = '<span class="spinner" aria-hidden="true"></span> Scoring 9 crops…';
    try {
      const res = await getRecommendation(user.id, values);
      result = res;
      target.innerHTML = resultHtml(res);
      radarChart('reco-radar', res.recommended.factors.map((f) => f.label), res.recommended.factors.map((f) => f.score));
      showToast(`${res.recommended.crop} looks like the best fit for your field.`);
      history = await historyForFarmer(user.id);
    } catch (error) {
      toastError(error);
      errorBox.textContent = error.message || 'Could not score the crops. Check the values and try again.';
      errorBox.classList.remove('hidden');
    } finally {
      button.disabled = false;
      button.innerHTML = original;
    }
  });
}
