// Marketplace: photographic product grid with instant search, filters and sorting.
import { pageHeader, statusBadge, emptyState } from '../../components/ui.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate } from '../../utils/format.js';
import { PHOTOS, CROPS, CROP_NAMES, CROP_CATEGORIES, cropImage } from '../../config/constants.js';
import { photoOf } from '../../utils/photos.js';
import { searchListings, marketplaceStats } from '../../services/marketplaceService.js';
import { PROVINCES } from '../../data/locations.js';
import { picture } from '../../utils/media.js';
import { mountBgVideo, unmountBgVideo } from '../../components/bgVideo.js';

let all = [];
let filters = {};

const cardFor = (l) => `
  <article class="market-card reveal">
    <a href="/marketplace/${esc(l.id)}" class="block relative">
      <div class="market-media">
        ${picture(photoOf(l, cropImage(l.crop)), { alt: `${l.crop} from ${l.district}`, sizes: '(min-width: 1240px) 280px, (min-width: 640px) 33vw, 50vw' })}
        <span class="chip">${esc(l.crop)}</span>
        <span class="price">PKR ${Math.round(l.pricePerKg).toLocaleString()} / kg</span>
      </div>
    </a>
    <div class="market-body">
      <div class="flex items-start justify-between gap-2">
        <a href="/marketplace/${esc(l.id)}" class="market-name no-underline">${esc(l.crop)} · Grade ${esc(l.grade ?? 'A')}</a>
      </div>
      <div class="market-meta">
        <span>${icon('mapPin', 'w-3 h-3')} ${esc(l.village ? l.village + ', ' : '')}${esc(l.district)}</span>
        <span>${icon('package', 'w-3 h-3')} ${esc(formatKg(l.quantityKg))}</span>
        <span>${icon('calendar', 'w-3 h-3')} ${esc(formatDate(l.harvestDate))}</span>
      </div>
      <div class="flex items-center gap-2 pt-1">
        <span class="w-6 h-6 rounded-full grid place-items-center text-[10px] font-extrabold text-white" style="background:linear-gradient(135deg,#218C45,#65D927)">${esc(l.farmerName.split(' ').map((p) => p[0]).slice(0, 2).join(''))}</span>
        <span class="text-[12px] text-stone-500 truncate">${esc(l.farmerName)}</span>
        ${statusBadge(l.availability)}
      </div>
      <div class="market-foot">
        <a class="btn btn-primary btn-sm flex-1" href="/marketplace/${esc(l.id)}">View details</a>
        <a class="btn btn-outline btn-sm" href="/marketplace/${esc(l.id)}" aria-label="Contact farmer">${icon('phone', 'w-4 h-4')}</a>
      </div>
    </div>
  </article>`;

const emptyGrid = () => `
  <div class="col-span-full">
    ${emptyState({ icon: 'search', title: 'No listings match these filters', text: 'Try a different crop, district or price range.', actionHtml: '<button class="btn btn-outline btn-sm" data-clear>Clear all filters</button>' })}
  </div>`;

export function meta() {
  return {
    title: 'Marketplace — graded crops from verified farms',
    description: 'Browse live wheat, rice, maize, cotton and fresh produce listings from verified Pakistani farmers. Filter by crop, district and price per kg.',
    path: '/marketplace',
  };
}

export async function render({ query, user }) {
  all = await searchListings({});
  const stats = await marketplaceStats();
  filters = {
    query: query.q ?? '', crop: query.crop ?? '', category: query.category ?? '',
    province: query.province ?? '', minQuantityKg: query.minQty ?? '', maxPricePerKg: query.maxPrice ?? '',
    sort: query.sort ?? 'newest',
  };

  return `
  ${pageHeader({
    eyebrow: 'Farm to market',
    title: 'The AgriNova marketplace',
    subtitle: 'Graded wheat, rice, cotton, maize and fresh produce straight from verified Pakistani farms. Filter by crop, district and price, then send a direct inquiry.',
    photo: PHOTOS.page.marketHall,
    video: PHOTOS.marketVideo,
    videoPoster: PHOTOS.marketPoster,
    actionsHtml: user?.role === 'farmer'
      ? `<a class="btn btn-gold" href="/farmer/harvests">${icon('wheat')} My harvests</a>
         <a class="btn btn-light" href="/marketplace?sort=priceAsc">${icon('trend')} Cheapest first</a>`
      : user?.role === 'buyer'
        ? `<a class="btn btn-gold" href="/buyer/inquiries">${icon('inbox')} My inquiries</a>
           <a class="btn btn-light" href="/marketplace?sort=priceAsc">${icon('trend')} Cheapest first</a>`
        : user?.role === 'admin'
          ? `<a class="btn btn-gold" href="/admin/dashboard">${icon('grid')} Admin dashboard</a>
             <a class="btn btn-light" href="/marketplace?sort=priceAsc">${icon('trend')} Cheapest first</a>`
        : `<a class="btn btn-gold" href="/register/buyer">${icon('basket')} Register as buyer</a>
           <a class="btn btn-light" href="/marketplace?sort=priceAsc">${icon('trend')} Cheapest first</a>`,
    stats: [
      { label: 'Live listings', value: stats.listings },
      { label: 'Tonnes available', value: Math.round(stats.totalKg / 1000) },
      { label: 'Farming districts', value: stats.districts },
      { label: 'Average price / kg', value: `PKR ${Math.round(stats.avgPrice)}` },
    ],
  })}

  <div class="card card-pad mt-5 reveal">
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
      <div class="search-wrap">
        <label class="sr-only" for="mq">Search by crop, farmer, village or district</label>
        ${icon('search')}
        <input class="input" id="mq" type="search" placeholder="Search crop, farmer, village or district…" value="${esc(filters.query)}" />
      </div>
      <div>
        <label class="sr-only" for="crop">Filter by crop</label>
        <select class="select" id="crop">
          <option value="">All crops</option>
          ${CROP_NAMES.map((c) => `<option value="${esc(c)}" ${filters.crop === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="sr-only" for="province">Filter by province</label>
        <select class="select" id="province">
          <option value="">All provinces</option>
          ${Object.keys(PROVINCES).map((p) => `<option value="${esc(p)}" ${filters.province === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="sr-only" for="maxPrice">Maximum price per kilogram in PKR</label>
        <input class="input" id="maxPrice" type="number" min="0" inputmode="numeric" placeholder="Max PKR / kg" value="${esc(filters.maxPricePerKg)}" />
      </div>
      <div>
        <label class="sr-only" for="sort">Sort listings</label>
        <select class="select" id="sort">
        ${[['newest', 'Newest first'], ['priceAsc', 'Price: low to high'], ['priceDesc', 'Price: high to low'], ['quantityDesc', 'Largest quantity'], ['harvestSoon', 'Harvest date soonest']]
          .map(([v, l]) => `<option value="${v}" ${filters.sort === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-2 mt-3">
      <span class="text-[11px] font-bold uppercase tracking-wider text-stone-400">Categories</span>
      ${CROP_CATEGORIES.map((c) => `<button type="button" class="badge ${filters.category === c ? 'badge-green' : 'badge-stone'}" data-category="${esc(c)}" aria-pressed="${filters.category === c}">${esc(c)}</button>`).join('')}
      <button class="btn btn-ghost btn-sm ml-auto" data-clear>${icon('refresh', 'w-3.5 h-3.5')} Clear</button>
    </div>
  </div>

  <div class="flex flex-wrap items-center justify-between gap-3 mt-6 mb-4">
    <h2 class="text-[18px] text-forest">Available harvests</h2>
    <div class="text-[12px] text-stone-500" aria-live="polite"><span id="result-count">${all.length}</span> listings · prices shown per kg</div>
  </div>
  <div id="market-grid" class="market-grid">${all.length ? all.map(cardFor).join('') : emptyGrid()}</div>`;
}

function apply() {
  const q = filters.query.trim().toLowerCase();
  const rows = all.filter((l) => {
    if (q && ![l.crop, l.farmerName, l.village, l.district, l.province, l.description].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))) return false;
    if (filters.crop && l.crop !== filters.crop) return false;
    if (filters.category && !(CROPS.find((c) => c.name === l.crop)?.category === filters.category)) return false;
    if (filters.province && l.province !== filters.province) return false;
    if (filters.maxPricePerKg && l.pricePerKg > Number(filters.maxPricePerKg)) return false;
    if (filters.minQuantityKg && l.quantityKg < Number(filters.minQuantityKg)) return false;
    return true;
  });
  const sorters = {
    newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    priceAsc: (a, b) => a.pricePerKg - b.pricePerKg,
    priceDesc: (a, b) => b.pricePerKg - a.pricePerKg,
    quantityDesc: (a, b) => b.quantityKg - a.quantityKg,
    harvestSoon: (a, b) => new Date(a.harvestDate) - new Date(b.harvestDate),
  };
  rows.sort(sorters[filters.sort] ?? sorters.newest);
  return rows;
}

function paint(root) {
  const rows = apply();
  root.querySelector('#market-grid').innerHTML = rows.length ? rows.map(cardFor).join('') : emptyGrid();
  root.querySelector('#result-count').textContent = rows.length;
  root.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
  root.querySelectorAll('[data-category]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.category === filters.category)));
}

export function mount({ root }) {
  mountBgVideo(root, { src: PHOTOS.marketVideo, poster: PHOTOS.marketPoster });
  const mq = root.querySelector('#mq');
  const crop = root.querySelector('#crop');
  const province = root.querySelector('#province');
  const maxPrice = root.querySelector('#maxPrice');
  const sort = root.querySelector('#sort');

  const read = () => {
    filters = { ...filters, query: mq.value, crop: crop.value, province: province.value, maxPricePerKg: maxPrice.value, sort: sort.value };
    paint(root);
  };
  let timer;
  mq.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(read, 200); });
  [crop, province, sort].forEach((el) => el.addEventListener('change', read));
  maxPrice.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(read, 260); });

  root.addEventListener('click', (event) => {
    const cat = event.target.closest('[data-category]');
    if (cat) {
      filters.category = filters.category === cat.dataset.category ? '' : cat.dataset.category;
      root.querySelectorAll('[data-category]').forEach((b) => {
        b.className = `badge ${b.dataset.category === filters.category ? 'badge-green' : 'badge-stone'}`;
      });
      paint(root);
      return;
    }
    if (event.target.closest('[data-clear]')) {
      filters = { query: '', crop: '', category: '', province: '', maxPricePerKg: '', minQuantityKg: '', sort: 'newest' };
      mq.value = ''; crop.value = ''; province.value = ''; maxPrice.value = ''; sort.value = 'newest';
      root.querySelectorAll('[data-category]').forEach((b) => { b.className = 'badge badge-stone'; });
      paint(root);
    }
  });
}

export function unmount() {
  unmountBgVideo();
}
