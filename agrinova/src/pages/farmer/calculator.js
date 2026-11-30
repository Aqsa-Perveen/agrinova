// Sell or store calculator: compares selling now against storing and selling later.
import { pageHeader, sectionCard, banner } from '../../components/ui.js';
import { chartBox, barChart } from '../../components/charts.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR } from '../../utils/format.js';
import { PHOTOS } from '../../config/constants.js';
import { calculateSellOrStore, validateCalculatorInput, defaultCalculatorInput } from '../../services/calculatorService.js';

const fields = [
  ['quantity', 'Quantity (maund)', 'How much do you have?'],
  ['currentPrice', 'Price today (PKR / maund)', 'Local mandi rate'],
  ['futurePrice', 'Expected price later (PKR / maund)', 'Your own expectation'],
  ['storageCostPerUnitPerMonth', 'Storage cost (PKR / maund / month)', 'Ask a godown'],
  ['storageMonths', 'Months in storage', ''],
  ['transportCost', 'Transport cost (PKR)', 'To the market either way'],
  ['lossPercent', 'Expected loss in storage (%)', 'Moisture, pests, handling'],
];

export function render() {
  return `
  ${pageHeader({
    eyebrow: 'Selling',
    title: 'Sell now or store?',
    subtitle: 'A simple, honest comparison of two choices using only the numbers you enter. No price prediction — just arithmetic you can check.',
    photo: PHOTOS.page.scale,
    actionsHtml: `<a class="btn btn-gold" href="/farmer/storage">${icon('warehouse')} Find storage</a>
      <a class="btn btn-light" href="/farmer/calculator?reset=1">${icon('refresh')} Reset numbers</a>`,
    stats: [
      { label: 'Decision rule', value: 'Net profit' },
      { label: 'Price forecasts', value: 'None' },
      { label: 'Inputs', value: 7 },
      { label: 'Loss modelled', value: 'Yes' },
    ],
  })}

  <div class="grid gap-5 mt-5 lg:grid-cols-[1fr_1.3fr]">
    ${sectionCard({
      title: 'Your numbers',
      subtitle: 'Adjust any value — the result updates instantly',
      bodyHtml: `
        <form id="calc-form" class="grid gap-x-4 sm:grid-cols-2">
          ${fields.map(([name, label, help]) => `
            <div class="field">
              <label class="label" for="c-${name}">${esc(label)}</label>
              <input class="input" id="c-${name}" name="${name}" type="number" inputmode="decimal" step="any" min="0" value="${defaultCalculatorInput[name]}" aria-describedby="c-hint-${name} c-err-${name}" />
              <div class="hint" id="c-hint-${name}">${esc(help || 'Enter a value for ' + label.toLowerCase() + '.')}</div>
              <div class="err hidden" id="c-err-${name}" data-calc-error="${name}" role="alert"></div>
            </div>`).join('')}
        </form>`,
    })}

    <div class="space-y-5">
      <section class="card overflow-hidden">
        <div class="card-head"><div><h2 class="card-title">Result</h2><p class="card-sub">Net profit after storage, loss and transport</p></div></div>
        <div class="card-body" id="calc-result"></div>
      </section>
      ${sectionCard({ title: 'Sell now vs store', bodyHtml: chartBox('calc-chart', { height: 'h-56', label: 'Net profit comparison' }) })}
      ${banner({ tone: 'blue', iconName: 'info', title: 'How the maths works', text: 'Sell now = quantity × price today − transport. Store = (quantity − expected loss) × future price − storage cost − transport. The break-even price tells you the future price you would need just to match selling today.' })}
    </div>
  </div>`;
}

function paint() {
  const form = document.getElementById('calc-form');
  if (!form) return;
  const input = Object.fromEntries(new FormData(form).entries());
  const errors = validateCalculatorInput(input);
  const result = document.getElementById('calc-result');
  if (!result) return;
  const invalid = Object.keys(errors);
  form.querySelectorAll('input').forEach((el) => el.removeAttribute('aria-invalid'));
  form.querySelectorAll('[data-calc-error]').forEach((el) => { el.textContent = ''; el.classList.add('hidden'); });
  invalid.forEach((name) => {
    form.querySelector(`[name="${name}"]`)?.setAttribute('aria-invalid', 'true');
    const slot = form.querySelector(`[data-calc-error="${name}"]`);
    if (slot) { slot.textContent = errors[name]; slot.classList.remove('hidden'); }
  });
  if (invalid.length) {
    result.innerHTML = `<div class="text-[13px] text-[#B83A25] flex items-center gap-2" role="alert">${icon('alert', 'w-4 h-4')} Please check ${invalid.length === 1 ? 'the highlighted field' : `the ${invalid.length} highlighted fields`}.</div>`;
    return;
  }
  const r = calculateSellOrStore(input);
  const betterStore = r.better === 'store';
  result.innerHTML = `
    <div class="rounded-2xl px-4 py-3 mb-4 ${betterStore ? 'bg-brand-50 border border-brand-200' : 'bg-[#FEF7E4] border border-[#F5E3B0]'}">
      <div class="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider ${betterStore ? 'text-brand-800' : 'text-[#8A6116]'}">
        ${icon(betterStore ? 'warehouse' : 'rupee', 'w-4 h-4')} ${betterStore ? 'Storing looks better' : 'Selling now looks better'}
      </div>
      <div class="text-[24px] font-extrabold text-forest mt-1">${esc(formatPKR(Math.abs(r.difference)))} <span class="text-[12px] font-semibold text-stone-500">${betterStore ? 'more profit by storing' : 'more profit by selling now'}</span></div>
    </div>
    <div class="grid gap-3 sm:grid-cols-2">
      <div class="rounded-xl border border-[#E9EDE3] p-3">
        <div class="text-[11px] uppercase tracking-wider font-bold text-stone-400">Sell now</div>
        <div class="text-[18px] font-extrabold text-forest mt-1">${esc(formatPKR(Math.round(r.sellNow.net)))}</div>
        <div class="text-[11px] text-stone-500 mt-1">Revenue ${esc(formatPKR(Math.round(r.sellNow.revenue)))} − transport</div>
      </div>
      <div class="rounded-xl border border-[#E9EDE3] p-3">
        <div class="text-[11px] uppercase tracking-wider font-bold text-stone-400">Store and sell later</div>
        <div class="text-[18px] font-extrabold text-forest mt-1">${esc(formatPKR(Math.round(r.store.net)))}</div>
        <div class="text-[11px] text-stone-500 mt-1">${r.store.quantityAfterLoss.toFixed(1)} maund after loss · storage ${esc(formatPKR(Math.round(r.store.storageCost)))}</div>
      </div>
    </div>
    <div class="mt-3 flex items-start gap-2 text-[12px] text-stone-600">
      ${icon('target', 'w-4 h-4 text-brand-600 mt-0.5')}
      <span>Break-even future price: <strong class="text-forest">${esc(formatPKR(Math.round(r.breakEvenFuturePrice)))}</strong> per maund. Above this, storing wins.</span>
    </div>`;
  barChart('calc-chart', ['Sell now', 'Store then sell'], [Math.round(r.sellNow.net), Math.round(r.store.net)], { label: 'Net PKR', colour: '#218C45' });
}

export function mount() {
  document.getElementById('calc-form')?.addEventListener('input', paint);
  paint();
}
