// Sell-or-store calculator. Uses only the numbers the farmer enters - no price prediction.
export function validateCalculatorInput(input) {
  const errors = {};
  const positive = ['quantity', 'currentPrice', 'futurePrice', 'storageCostPerUnitPerMonth', 'transportCost', 'storageMonths'];
  for (const key of positive) {
    const n = Number(input[key]);
    if (String(input[key] ?? '').trim() === '' || !Number.isFinite(n) || n < 0) errors[key] = 'Enter a valid number';
  }
  const loss = Number(input.lossPercent);
  if (!Number.isFinite(loss) || loss < 0 || loss > 100) errors.lossPercent = 'Loss must be between 0 and 100%';
  return errors;
}

export function calculateSellOrStore(input) {
  const quantity = Number(input.quantity);
  const currentPrice = Number(input.currentPrice);
  const futurePrice = Number(input.futurePrice);
  const storageCost = Number(input.storageCostPerUnitPerMonth);
  const transport = Number(input.transportCost);
  const months = Number(input.storageMonths);
  const lossPercent = Number(input.lossPercent);

  const sellNow = { revenue: quantity * currentPrice, net: quantity * currentPrice - transport };

  const quantityAfterLoss = quantity * (1 - lossPercent / 100);
  const storedRevenue = quantityAfterLoss * futurePrice;
  const storedCost = quantity * storageCost * months + transport;
  const store = {
    quantityAfterLoss,
    revenue: storedRevenue,
    storageCost: quantity * storageCost * months,
    transportCost: transport,
    totalCost: storedCost,
    net: storedRevenue - storedCost,
  };

  const difference = store.net - sellNow.net;
  const breakEvenFuturePrice = quantityAfterLoss > 0
    ? (sellNow.net + storedCost) / quantityAfterLoss
    : 0;

  return {
    sellNow, store, difference, breakEvenFuturePrice,
    better: difference >= 0 ? 'store' : 'sell',
  };
}

export const defaultCalculatorInput = {
  quantity: 100, currentPrice: 4000, futurePrice: 4600,
  storageCostPerUnitPerMonth: 20, transportCost: 5000, storageMonths: 3, lossPercent: 2,
};
