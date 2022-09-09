import {
  getAskOrders as getBitkubAskOrders,
  getTickers as getBitkubTickers,
} from './connections/bitkub';
import {
  getAskOrders as getBinanceAskOrders,
  getExchangeInfo as getBinanceExchangeInfo,
} from './connections/binance';
import { notify } from './connections/lineNotify';

const prefix = 'PRICE DIFF';
const console = require('./console')(prefix);

let binancePrecisions;
async function priceDiff(trackedCoin) {
  const threshold = Number(process.env.AUDIT_PRICE_DIFF_THRESHOLD);
  const suppressThreshold = Number(process.env.AUDIT_PRICE_DIFF_SUPPRESS_THRESHOLD);
  const priceDiffTimeout = Number(process.env.AUDIT_PRICE_DIFF_TIMEOUT);
  const usdtAskOrders = await getBitkubAskOrders('THB_USDT', 1);
  const USDTTHB = usdtAskOrders[0][3];

  const bitkubTicket = await getBitkubTickers();
  const topVolumeBitkubSymbol = Object.entries(bitkubTicket)
    .map((entry) => {
      const [symbol, item] = entry;
      item.symbol = symbol;
      return item;
    })
    .sort((a, b) => b.quoteVolume - a.quoteVolume)
    .slice(0, 20)
    .map((item) => item.symbol);
  console.log('Top 20 Bitkub Symbol by Volume', topVolumeBitkubSymbol);

  Object.keys(trackedCoin).forEach(async (coinName) => {
    console.log(`Processing: ${coinName}`);
    const coin = trackedCoin[coinName];
    const { bitkubSymbol, binanceSymbol } = coin;
    if (!bitkubSymbol || !binanceSymbol) return;
    if (!topVolumeBitkubSymbol.includes(bitkubSymbol)) return;
    const bitkubAskOrders = await getBitkubAskOrders(bitkubSymbol, 1);
    const binanceAskOrders = await getBinanceAskOrders(binanceSymbol, 1);
    if (!bitkubAskOrders[0] || !binanceAskOrders[0]) {
      return;
    }
    const bitkubLowestAsk = bitkubAskOrders[0][3];
    const binanceLowestAskUsd = binanceAskOrders[0].price;
    const binanceLowestAskThb = binanceLowestAskUsd * USDTTHB;
    const diff = Math.abs(bitkubLowestAsk - binanceLowestAskThb);
    const isBitkubPremium = bitkubLowestAsk - binanceLowestAskThb > 0;
    const pdiff = (diff / Math.min(bitkubLowestAsk, binanceLowestAskThb)) * 100;
    const usdPrecision = binancePrecisions[binanceSymbol];
    const thbPrecision = usdPrecision > 2 ? usdPrecision - 2 : 0;
    console.log(`${coinName} bitkub lowest ask price: ${bitkubLowestAsk.toFixed(thbPrecision)}`);
    console.log(
      `${coinName} binance lowest ask price: ${binanceLowestAskThb.toFixed(thbPrecision)} (${Number(
        binanceLowestAskUsd,
      ).toFixed(usdPrecision)} USD)`,
    );
    console.log(`${coinName} Price diff: ${pdiff.toFixed(2)}%`);
    if (coin.priceDiff) {
      console.log(`${coinName} Previous price diff: ${coin.priceDiff.toFixed(2)}%`);
    }
    if (coin.priceDiff && (pdiff - coin.priceDiff) / coin.priceDiff > suppressThreshold) {
      delete coin.priceDiff;
    }
    if (
      ((bitkubLowestAsk >= 1 && pdiff > threshold) ||
        (bitkubLowestAsk < 1 && pdiff > 2 * threshold)) &&
      !coin.priceDiff
    ) {
      coin.priceDiff = pdiff;
      if (coin.priceDiffTimeout) clearTimeout(coin.priceDiffTimeout);
      coin.priceDiffTimeout = setTimeout(() => {
        delete coin.priceDiff;
        delete coin.priceDiffTimeout;
      }, priceDiffTimeout);
      notify({
        message: `[${prefix}] ${coinName}\nbitkub: ${bitkubLowestAsk.toFixed(thbPrecision)} ${isBitkubPremium ? '>' : '<'
          } binance: ${binanceLowestAskThb.toFixed(thbPrecision)}\ndiff: ${pdiff.toFixed(
            2,
          )}%, USDT rate: ${USDTTHB}\nvolume: ${bitkubTicket[bitkubSymbol].quoteVolume.toLocaleString(
            undefined,
            {
              maximumFractionDigits: 0,
            },
          )} THB`,
      });
    }
  });
}

export default async function startPriceDiff(trackedCoin) {
  const { AUDIT_INTERVAL } = process.env;

  const binanceExchangeInfo = await getBinanceExchangeInfo();
  binancePrecisions = binanceExchangeInfo.symbols
    .filter(
      ({ symbol }) =>
        Object.values(trackedCoin).filter(({ binanceSymbol }) => binanceSymbol === symbol).length >
        0,
    )
    .map((symbol) => {
      const priceFilter = symbol.filters.filter(({ filterType }) => filterType === 'PRICE_FILTER');
      let decimal = -Math.log10(priceFilter[0].tickSize);
      decimal = decimal < 0 ? 0 : decimal;
      return {
        symbol: symbol.symbol,
        decimal,
      };
    })
    .reduce((result, symbol) => {
      // eslint-disable-next-line no-param-reassign
      result[symbol.symbol] = symbol.decimal;
      return result;
    }, {});

  priceDiff(trackedCoin);
  setInterval(() => {
    priceDiff(trackedCoin);
  }, AUDIT_INTERVAL);
}
