// Chart.js helpers with the AgriNova palette.
// Chart.js (~200 kB) is imported on demand so it never blocks a page that has no charts.
import { t, getLanguage } from '../services/language.js';

const chartFontFamily = () =>
  getLanguage() === 'ur'
    ? '"Noto Naskh Arabic", "Plus Jakarta Sans", system-ui, sans-serif'
    : '"Plus Jakarta Sans", system-ui, sans-serif';

let chartLib = null;
let chartLibPromise = null;

function loadChart() {
  if (chartLib) return Promise.resolve(chartLib);
  if (!chartLibPromise) {
    chartLibPromise = import('chart.js/auto').then((mod) => {
      const Chart = mod.default;
      Chart.defaults.font.family = chartFontFamily();
      Chart.defaults.font.size = 11;
      Chart.defaults.color = '#5F6F66';
      Chart.defaults.animation = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? false : { duration: 600 };
      chartLib = Chart;
      return Chart;
    });
  }
  return chartLibPromise;
}

const instances = new Map();

export const CHART_COLOURS = {
  forest: '#123D2A', agri: '#218C45', fresh: '#65B741', lime: '#65D927',
  gold: '#F4C542', blue: '#3B7BBF', clay: '#C2452D', muted: '#DDE7DA',
};

export const chartBox = (id, { height = 'h-56', empty = false, emptyText = t('No data yet'), label = '' } = {}) => `
  <div class="chart-box ${height}">
    ${empty
      ? `<div class="chart-empty" style="height:100%">${emptyText}</div>`
      : `<canvas id="${id}" role="img" aria-label="${label}"></canvas>`}
  </div>`;

export async function drawChart(id, config) {
  const canvas = document.getElementById(id);
  if (!canvas) return null;
  const Chart = await loadChart();
  Chart.defaults.font.family = chartFontFamily();
  // The page may have changed while Chart.js was downloading.
  if (!canvas.isConnected) return null;
  instances.get(id)?.destroy();
  // Urdu charts read right to left and use Urdu number formatting.
  const finalConfig = getLanguage() === 'ur'
    ? { ...config, options: { ...(config.options ?? {}), rtl: true, locale: 'ur-PK' } }
    : config;
  const chart = new Chart(canvas.getContext('2d'), finalConfig);
  instances.set(id, chart);
  return chart;
}

export function destroyAllCharts() {
  instances.forEach((chart) => chart.destroy());
  instances.clear();
}

const gradient = (ctx, area, from, to) => {
  if (!area) return from;
  const g = ctx.createLinearGradient(0, area.top, 0, area.bottom);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  return g;
};

export function lineChart(id, labels, data, { label = 'Value', colour = CHART_COLOURS.agri, fill = 'rgba(101, 183, 65, .18)' } = {}) {
  return drawChart(id, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label, data, borderColor: colour, borderWidth: 2.5, tension: 0.4,
        pointBackgroundColor: '#fff', pointBorderColor: colour, pointBorderWidth: 2, pointRadius: 3.5,
        fill: true,
        backgroundColor: (context) => {
          const { ctx, chartArea } = context.chart;
          return gradient(ctx, chartArea, fill, 'rgba(255,255,255,0)');
        },
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { backgroundColor: '#123D2A', padding: 10, cornerRadius: 8, displayColors: false } },
      scales: {
        x: { grid: { display: false }, border: { display: false } },
        y: { beginAtZero: true, grid: { color: '#F0F2EC' }, border: { display: false }, ticks: { maxTicksLimit: 5 } },
      },
    },
  });
}

export function barChart(id, labels, data, { label = 'Value', colour = CHART_COLOURS.agri, horizontal = false } = {}) {
  return drawChart(id, {
    type: 'bar',
    data: { labels, datasets: [{ label, data, backgroundColor: colour, borderRadius: 7, maxBarThickness: 34 }] },
    options: {
      responsive: true, maintainAspectRatio: false, indexAxis: horizontal ? 'y' : 'x',
      plugins: { legend: { display: false }, tooltip: { backgroundColor: '#123D2A', padding: 10, cornerRadius: 8, displayColors: false } },
      scales: {
        x: { grid: { display: false }, border: { display: false } },
        y: { beginAtZero: true, grid: { color: '#F0F2EC' }, border: { display: false }, ticks: { maxTicksLimit: 5 } },
      },
    },
  });
}

export function doughnutChart(id, labels, data, colours = []) {
  return drawChart(id, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colours.length ? colours : [CHART_COLOURS.agri, CHART_COLOURS.gold, CHART_COLOURS.blue, CHART_COLOURS.clay, CHART_COLOURS.muted],
        borderWidth: 3, borderColor: '#fff', hoverOffset: 4,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '66%',
      plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 9, boxHeight: 9, usePointStyle: true, pointStyle: 'circle', padding: 12, font: { size: 11 } } },
        tooltip: { backgroundColor: '#123D2A', padding: 10, cornerRadius: 8 },
      },
    },
  });
}

export function radarChart(id, labels, data) {
  return drawChart(id, {
    type: 'radar',
    data: {
      labels,
      datasets: [{
        label: 'Suitability',
        data,
        borderColor: CHART_COLOURS.agri,
        backgroundColor: 'rgba(33, 140, 69, .18)',
        pointBackgroundColor: CHART_COLOURS.agri, pointRadius: 3, borderWidth: 2,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { r: { beginAtZero: true, max: 100, grid: { color: '#E7EDE4' }, angleLines: { color: '#E7EDE4' }, pointLabels: { font: { size: 10 } }, ticks: { display: false } } },
    },
  });
}

export const STATUS_COLOURS = {
  pending: CHART_COLOURS.gold, accepted: CHART_COLOURS.agri, completed: CHART_COLOURS.forest,
  rejected: CHART_COLOURS.clay, cancelled: CHART_COLOURS.muted, published: CHART_COLOURS.agri,
  draft: CHART_COLOURS.muted, sold: CHART_COLOURS.blue, available: CHART_COLOURS.fresh,
};
