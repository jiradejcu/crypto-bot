import { getAskOrders as getBitkubAskOrders } from './connections/bitkub';
import { getAskOrders as getBinanceAskOrders } from './connections/binance';
import { notify } from './connections/lineNotify';

const prefix = 'PRICE DIFF';
const console = require('./console')(prefix);

async function priceDiff(trackedCoin) {
  const threshold = Number(process.env.AUDIT_PRICE_DIFF_THRESHOLD);
  const suppressThreshold = Number(process.env.AUDIT_PRICE_DIFF_SUPPRESS_THRESHOLD);
  const priceDiffTimeout = Number(process.env.AUDIT_PRICE_DIFF_TIMEOUT);
  const usdtAskOrders = await getBitkubAskOrders('THB_USDT', 1);
  const USDTTHB = usdtAskOrders[0][3];
  Object.keys(trackedCoin).forEach(async (coinName) => {
    const coin = trackedCoin[coinName];
    const { bkSymbol, binanceSymbol } = coin;
    if (!bkSymbol || !binanceSymbol) return;
    const bitkubAskOrders = await getBitkubAskOrders(bkSymbol, 1);
    const binanceAskOrders = await getBinanceAskOrders(binanceSymbol, 1);
    // Dont do anything if there is not ask order either on bk or binance
    if (!bitkubAskOrders[0] || !binanceAskOrders[0]) {
      return;
    }
    const bitkubLowestAsk = bitkubAskOrders[0][3];
    const binanceLowestAskUsd = binanceAskOrders[0].price;
    const binanceLowestAskThb = binanceLowestAskUsd * USDTTHB;
    const diff = Math.abs(bitkubLowestAsk - binanceLowestAskThb);
    const isBitkubPremium = bitkubLowestAsk - binanceLowestAskThb > 0;
    const pdiff = (diff / Math.min(bitkubLowestAsk, binanceLowestAskThb)) * 100;
    console.log(`[${prefix}] ${coinName} bitkub lowest ask price: ${bitkubLowestAsk}`);
    console.log(
      `[${prefix}] ${coinName} binance lowest ask price: ${binanceLowestAskThb.toFixed(
        2,
      )} (${Number(binanceLowestAskUsd).toFixed(2)} USD)`,
    );
    console.log(`[${prefix}] ${coinName} Price diff: ${pdiff.toFixed(2)}%`);
    if (coin.priceDiff) {
      console.log(`[${prefix}] ${coinName} Previous price diff: ${coin.priceDiff.toFixed(2)}%`);
    }
    if (coin.priceDiff && (pdiff - coin.priceDiff) / coin.priceDiff > suppressThreshold) {
      delete coin.priceDiff;
    }
    if (pdiff > threshold && !coin.priceDiff) {
      coin.priceDiff = pdiff;
      if (coin.priceDiffTimeout) clearTimeout(coin.priceDiffTimeout);
      coin.priceDiffTimeout = setTimeout(() => {
        delete coin.priceDiff;
        delete coin.priceDiffTimeout;
      }, priceDiffTimeout);
      notify({
        message: `[${prefix}] ${coinName}\nbitkub: ${bitkubLowestAsk} ${
          isBitkubPremium ? '>' : '<'
        } binance: ${binanceLowestAskThb.toFixed(2)}\ndiff: ${pdiff.toFixed(
          2,
        )}%, USDT rate: ${USDTTHB}`,
      });
    }
  });
}

export default async function startPriceDiff(trackedCoin) {
  const { AUDIT_INTERVAL } = process.env;

  setInterval(() => {
    priceDiff(trackedCoin);
  }, AUDIT_INTERVAL);
}
