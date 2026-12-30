// Crop advisor: trained ML model first, rule-based estimate when it is down.
// Both answers arrive in the same shape, so one result view handles both.
import { pageHeader, sectionCard, emptyState, progressBar, banner } from '../../components/ui.js';
import { inputField, selectField, provinceDistrictFields, applyFieldErrors } from '../../components/forms.js';
import { chartBox, radarChart } from '../../components/charts.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { PHOTOS, SOIL_TYPES, SEASONS, WATER_LEVELS, cropImage } from '../../config/constants.js';
import { getRecommendation, historyForFarmer, getModelInfo } from '../../services/recommendationService.js';
import { getUser } from '../../services/userService.js';
import { t } from '../../services/language.js';

let result = null;
let history = [];
let advisorInfo = null;

const CONFIDENCE = {
  high: { label: 'High confidence', cls: 'badge-green' },
  medium: { label: 'Medium confidence', cls: 'badge-amber' },
  low: { label: 'Low confidence', cls: 'badge-red' },
};

const percent = (item) => Math.round(Number(item?.probability ?? (item?.score ?? 0) / 100) * 100);

const accuracyText = (info) => {
  const accuracy = info?.models?.full?.headlineMetrics?.accuracy;
  return Number.isFinite(accuracy) ? `${Math.round(accuracy * 100)}% ${t('test accuracy')}` : null;
};

const trainedRows = (info) => {
  const counts = info?.models?.full?.trainedOn;
  if (!counts) return null;
  return t('{kaggle} Kaggle + {synthetic} synthetic rows', { kaggle: counts.kaggle?.toLocaleString?.() ?? counts.kaggle, synthetic: counts.synthetic?.toLocaleString?.() ?? counts.synthetic });
};

export async function render({ user }) {
  const [profile, past, info] = await Promise.all([
    getUser(user.id),
    historyForFarmer(user.id),
    getModelInfo().catch(() => null),
  ]);
  history = past;
  advisorInfo = info;

  const cropsModelled = info?.classes?.length ?? 15;
  const engineLabel = t(info?.engine?.label ?? 'Rules');

  return `
  ${pageHeader({
    eyebrow: t('Growing'),
    title: t('Crop advisor'),
    subtitle: t('Tell AgriNova about your soil, water and weather. The advisor ranks the crops that fit your field and explains every factor.'),
    photo: PHOTOS.page.cropAdvisor,
    actionsHtml: `<a class="btn btn-gold" href="/farmer/harvests">${icon('wheat')} ${esc(t('My harvests'))}</a>
      <a class="btn btn-light" href="/farmer/calculator">${icon('scale')} ${esc(t('Sell or store'))}</a>`,
    stats: [
      { label: t('Crops modelled'), value: cropsModelled },
      { label: t('Factors checked'), value: info?.available ? 7 : 9 },
      { label: t('Past runs'), value: history.length },
      { label: t('Engine'), value: engineLabel },
    ],
  })}

  <div class="mt-5">${info?.available
    ? banner({
      tone: 'blue', iconName: 'flask',
      title: t('Trained model {name} v{version}', { name: t(info.engine.label), version: info.modelVersion }),
      text: [
        trainedRows(info),
        accuracyText(info),
        info.syntheticCrops?.length ? t('Four crops ({crops}) are trained on synthetic rows only.', { crops: info.syntheticCrops.map((c) => t(c.charAt(0).toUpperCase() + c.slice(1))).join(', ') }) : '',
      ].filter(Boolean).join(' · '),
    })
    : banner({
      tone: 'amber', iconName: 'flask',
      title: t('AI service is unavailable — showing rule-based estimates'),
      text: t('Suggestions come from published reference ranges instead of the trained model. Results are saved and clearly marked as estimates.'),
    })}</div>

  <div class="grid gap-5 mt-5 lg:grid-cols-[1.05fr_1.35fr]">
    ${sectionCard({
      title: t('Your field and weather'),
      subtitle: t('Typical values for your area work well'),
      bodyHtml: `
        <form id="reco-form" novalidate>
          ${provinceDistrictFields({ province: profile.province || 'Punjab', district: profile.district || '' })}
          <div class="grid gap-x-4 sm:grid-cols-2 mt-4">
            ${selectField({ name: 'soilType', label: t('Soil type'), options: SOIL_TYPES.map((x) => ({ value: x, label: t(x) })), value: profile.soilType || 'Loam', required: true })}
            ${selectField({ name: 'water', label: t('Water availability'), options: WATER_LEVELS.map((x) => ({ value: x, label: t(x) })), value: 'Medium', required: true })}
            ${selectField({ name: 'season', label: t('Season'), options: SEASONS.map((x) => ({ value: x, label: t(x) })), value: SEASONS[0], required: true })}
            ${inputField({ name: 'temperature', label: t('Average temperature (°C)'), type: 'number', value: 20, step: '1', min: -5, max: 50, required: true })}
            ${inputField({ name: 'humidity', label: t('Humidity (%)'), type: 'number', value: 55, step: '1', min: 0, max: 100, required: true })}
            ${inputField({ name: 'rainfall', label: t('Average monthly rainfall in the growing season (mm)'), type: 'number', value: 60, step: '10', min: 0, max: 600, required: true, help: t('Monthly average, not the whole-season total.') })}
          </div>

          <label class="flex items-start gap-2 mt-4 text-[12px] text-stone-600 cursor-pointer">
            <input type="checkbox" id="no-soil" name="noSoil" value="yes" class="mt-0.5" />
            <span>${esc(t("I don't know my soil values"))} <span class="text-stone-400">${esc(t('(uses the weather-only model; confidence will be lower)'))}</span></span>
          </label>

          <div class="grid gap-x-4 sm:grid-cols-2 mt-4" data-soil-fields>
            ${inputField({ name: 'ph', label: t('Soil pH'), type: 'number', value: 7, step: '0.1', min: 3, max: 10, required: true })}
            ${inputField({ name: 'nitrogen', label: t('Nitrogen (kg/ha)'), type: 'number', value: 90, min: 0, max: 300, required: true })}
            ${inputField({ name: 'phosphorus', label: t('Phosphorus (kg/ha)'), type: 'number', value: 45, min: 0, max: 300, required: true })}
            ${inputField({ name: 'potassium', label: t('Potassium (kg/ha)'), type: 'number', value: 45, min: 0, max: 300, required: true })}
          </div>

          <div class="err hidden" data-form-error role="alert"></div>
          <button class="btn btn-primary w-full mt-2" type="submit">${icon('sprout')} ${esc(t('Recommend a crop'))}</button>
        </form>`,
    })}

    <div id="reco-result">
      ${result ? '' : sectionCard({
        title: t('Recommendation'),
        bodyHtml: emptyState({ icon: 'sprout', title: t('No recommendation yet'), text: t('Fill in your field details and press “Recommend a crop”.') }),
      })}
    </div>
  </div>

  ${sectionCard({
    title: t('Past recommendations'),
    subtitle: t('Every run is saved to your account'),
    padded: false,
    bodyHtml: history.length ? `<div class="divide-y divide-[#F0F2EC]">${history.slice(0, 6).map((h) => `
      <div class="flex items-center gap-3 px-4 py-3">
        <img src="${cropImage(h.recommended.crop)}" alt="" class="w-11 h-11 rounded-lg object-cover" loading="lazy" />
        <div class="min-w-0 flex-1">
          <div class="text-[13px] font-bold text-forest">${esc(t(h.recommended.crop))} <span class="text-[11px] font-medium text-stone-400">· ${esc(t('score {n}%', { n: h.recommended.score }))}</span></div>
          <div class="text-[11px] text-stone-500">${esc(t('{soil} soil · pH {ph} · {season} · {engine}', { soil: t(h.input.soilType || '—'), ph: h.input.ph ?? '—', season: t(h.input.season || '—'), engine: h.engine === 'ml' ? t('trained model') : t('rule estimate') }))}</div>
        </div>
        <div class="text-[11px] text-stone-400">${esc(formatDate(h.createdAt))}</div>
      </div>`).join('')}</div>` : emptyState({ icon: 'clock', title: t('No history yet'), text: t('Your saved recommendations will appear here.') }),
    })}
  `;
}

function factorHtml(factor) {
  // Rule-engine factors have a 0-100 score; model factors give value vs range.
  if (Number.isFinite(Number(factor.score))) {
    return `
      <div>
        <div class="flex justify-between text-[12px] mb-1"><span class="font-semibold text-forest">${esc(t(factor.label))}</span><span class="text-stone-500">${esc(t(factor.detail))}</span></div>
        ${progressBar(factor.score, 100, factor.score >= 70 ? 'green' : factor.score >= 40 ? 'gold' : 'red')}
      </div>`;
  }

  const range = Array.isArray(factor.typicalRange)
    ? `${factor.typicalRange[0]}–${factor.typicalRange[1]}`
    : '—';

  return `
    <div class="flex items-center justify-between gap-3 rounded-xl border border-[#EDF0E7] px-3 py-2">
      <div class="min-w-0">
        <div class="text-[12px] font-semibold text-forest">${esc(t(factor.label))}</div>
        <div class="text-[11px] text-stone-500">${esc(t('Your {value} · typical {range}', { value: factor.value, range }))}</div>
      </div>
      <span class="badge ${factor.inRange ? 'badge-green' : 'badge-amber'}">${esc(factor.inRange ? t('in range') : t('outside'))}</span>
    </div>`;
}

function modelPanel() {
  if (!advisorInfo) return '';
  const accuracy = advisorInfo.models?.full?.headlineMetrics?.accuracy;
  const rows = [
    [t('Model'), t(advisorInfo.engine?.label ?? '—')],
    [t('Version'), advisorInfo.modelVersion ?? '—'],
    [t('Trained on'), trainedRows(advisorInfo) ?? '—'],
    [t('Test accuracy'), Number.isFinite(accuracy) ? t('{n}% on held-out rows', { n: Math.round(accuracy * 100) }) : '—'],
    [t('Synthetic-only crops'), advisorInfo.syntheticCrops?.length ? advisorInfo.syntheticCrops.map((c) => t(c.charAt(0).toUpperCase() + c.slice(1))).join(', ') : t('None')],
  ];

  return sectionCard({
    title: t('About this advisor'),
    subtitle: t('Where the suggestions come from'),
    bodyHtml: `
      <div class="space-y-1.5">
        ${rows.map(([label, value]) => `<div class="flex justify-between gap-3 text-[12px]"><span class="text-stone-500">${esc(label)}</span><span class="font-semibold text-forest text-right">${esc(value)}</span></div>`).join('')}
      </div>
      <ul class="mt-3 space-y-1 text-[11px] text-stone-500 leading-relaxed list-disc ps-4">
        ${(advisorInfo.notes ?? []).map((note) => `<li>${esc(t(note))}</li>`).join('')}
        <li>${esc(t('Rainfall is read as mm per month during the growing season; the unit is an assumption from the training data, not a confirmed fact.'))}</li>
        <li>${esc(t("The probability is the model's class probability, not a guarantee that the crop will succeed."))}</li>
      </ul>`,
  });
}

function resultHtml(res) {
  const ranked = [res.recommended, ...(res.alternatives ?? [])].filter(Boolean);
  const confidence = CONFIDENCE[res.confidence] ?? CONFIDENCE.low;
  const trained = res.engine?.isTrainedModel === true;
  const canRadar = (res.recommended.factors ?? []).every((f) => Number.isFinite(Number(f.score)));

  return `
  <div class="space-y-5">
    <section class="card overflow-hidden reveal in">
      <div class="relative" style="height:170px">
        <img src="${cropImage(res.recommended.crop)}" alt="${esc(t(res.recommended.crop))}" class="w-full h-full object-cover" loading="lazy" decoding="async" />
        <div class="absolute inset-0" style="background:linear-gradient(to top,rgba(9,34,23,.9),transparent 65%)"></div>
        <div class="absolute inset-x-4 bottom-3 text-white">
          <div class="text-[11px] uppercase tracking-[.16em] text-[#A8F06A] font-bold">${esc(t('Best match'))}</div>
          <div class="text-[26px] font-extrabold leading-tight">${esc(t(res.recommended.crop))}</div>
          ${res.recommended.specificCrop && res.recommended.specificCrop.toLowerCase() !== String(res.recommended.crop).toLowerCase()
            ? `<div class="text-[12px] text-white/70">${esc(t(res.recommended.specificCrop.charAt(0).toUpperCase() + res.recommended.specificCrop.slice(1)))}</div>` : ''}
        </div>
        <div class="absolute end-4 top-4 rounded-xl bg-white/95 px-3 py-1.5 text-center">
          <div class="text-[20px] font-extrabold text-forest leading-none">${percent(res.recommended)}%</div>
          <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">${esc(t('probability'))}</div>
        </div>
      </div>
      <div class="card-body">
        <div class="flex flex-wrap items-center gap-2 mb-4">
          <span class="badge ${confidence.cls}">${esc(t(confidence.label))}</span>
          <span class="badge ${trained ? 'badge-blue' : 'badge-stone'}">${trained ? `${esc(t(res.engine.label))} v${esc(res.engine.version)}` : esc(t(res.engine.label))}</span>
          <span class="badge badge-stone">${esc(res.modelUsed === 'weather_only' ? t('weather-only model') : res.modelUsed === 'full' ? t('full model') : t('rules'))}</span>
        </div>

        ${trained ? '' : banner({
          tone: 'amber', iconName: 'flask',
          title: t('AI service is unavailable, showing a rule-based estimate.'),
          text: t("These scores compare your values with published ranges. They are not a trained model's output."),
        })}

        <div class="mt-4">
          <div class="text-[11px] uppercase tracking-[.14em] text-stone-400 font-bold mb-2">${esc(t('Top crops'))}</div>
          <div class="space-y-3">
            ${ranked.map((item, index) => `
              <div>
                <div class="flex justify-between text-[12px] mb-1">
                  <span class="font-semibold text-forest">${esc(t(item.crop))}${item.specificCrop && item.specificCrop.toLowerCase() !== String(item.crop).toLowerCase() ? ` <span class="text-stone-400 font-normal">· ${esc(t(item.specificCrop.charAt(0).toUpperCase() + item.specificCrop.slice(1)))}</span>` : ''}</span>
                  <span class="text-stone-500">${percent(item)}%</span>
                </div>
                ${progressBar(percent(item), 100, index === 0 ? 'green' : 'gold')}
              </div>`).join('')}
          </div>
        </div>

        ${(res.inputWarnings ?? []).length ? `
          <div class="mt-4 rounded-xl bg-[#FEF7E4] border border-[#F5E3B0] px-3 py-2 text-[11px] text-[#7A5510] leading-relaxed">
            ${res.inputWarnings.map((warning) => `<div>${esc(t(warning))}</div>`).join('')}
          </div>` : ''}

        <div class="mt-5">
          <div class="text-[11px] uppercase tracking-[.14em] text-stone-400 font-bold mb-2">${esc(t('Your values vs typical range'))}</div>
          <div class="space-y-2.5">
            ${(res.recommended.factors ?? []).map(factorHtml).join('')}
          </div>
        </div>

        ${(res.notes ?? []).length ? `
          <ul class="mt-4 space-y-1 text-[11px] text-stone-500 leading-relaxed list-disc ps-4">
            ${res.notes.map((note) => `<li>${esc(t(note))}</li>`).join('')}
          </ul>` : ''}

        <div class="mt-4 rounded-xl bg-[#F8FAF5] border border-[#EDF0E7] px-3 py-2 text-[12px] text-stone-600 leading-relaxed">
          ${icon('info', 'w-3.5 h-3.5 inline')} ${esc(t(res.engine.note))}
        </div>
        <a class="btn btn-primary w-full mt-3" href="/farmer/harvests">${icon('plus')} ${esc(t('Plan this harvest'))}</a>
      </div>
    </section>
    ${canRadar ? sectionCard({ title: t('Factor profile'), bodyHtml: chartBox('reco-radar', { height: 'h-56', label: t('Crop suitability factors') }) }) : ''}
    ${modelPanel()}
  </div>`;
}

export function mount({ root, user }) {
  const form = root.querySelector('#reco-form');
  const target = root.querySelector('#reco-result');
  const noSoil = root.querySelector('#no-soil');
  const soilBox = root.querySelector('[data-soil-fields]');
  const soilInputs = soilBox ? [...soilBox.querySelectorAll('input')] : [];

  const syncSoil = () => {
    const skip = Boolean(noSoil?.checked);
    if (soilBox) soilBox.classList.toggle('hidden', skip);
    soilInputs.forEach((input) => {
      input.disabled = skip;
      input.required = !skip;
    });
  };
  noSoil?.addEventListener('change', syncSoil);
  syncSoil();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form).entries());
    const skipSoil = Boolean(values.noSoil);
    delete values.noSoil;

    const button = form.querySelector('button[type="submit"]');
    const original = button.innerHTML;
    const errorBox = form.querySelector('[data-form-error]');
    errorBox.classList.add('hidden');
    button.disabled = true;
    button.innerHTML = `<span class="spinner" aria-hidden="true"></span> ${esc(t('Checking your field…'))}`;
    try {
      const res = await getRecommendation(user.id, values, { skipSoil });
      result = res;
      target.innerHTML = resultHtml(res);
      if ((res.recommended.factors ?? []).every((f) => Number.isFinite(Number(f.score)))) {
        radarChart('reco-radar', res.recommended.factors.map((f) => t(f.label)), res.recommended.factors.map((f) => f.score));
      }
      showToast(t('{crop} looks like the best fit for your field.', { crop: t(res.recommended.crop) }));
      history = await historyForFarmer(user.id);
    } catch (error) {
      toastError(error);
      if (error?.fields && Object.keys(error.fields).length) applyFieldErrors(form, error.fields);
      errorBox.textContent = error.message || t('Could not score the crops. Check the values and try again.');
      errorBox.classList.remove('hidden');
    } finally {
      button.disabled = false;
      button.innerHTML = original;
    }
  });
}
