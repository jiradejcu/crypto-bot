import {
  getAskOrders as getBitkubAskOrders,
  getBalance as getBitkubBalance,
  placeBid as placeBitkubBid,
} from './connections/bitkub';
import {
  getAskOrders as getBinanceAskOrders,
  getWallet as getBinanceWallet,
  placeBid as placeBinanceBid,
  getExchangeInfo,
} from './connections/binance';
import {
  roundLotSize,
  calculateFiatAmount,
  tradeIsPlacingBidOrder,
  tradeIsPlacingAskOrder,
} from './trade';
import { indexBy } from './helpers/array';
import trackedCoin from './constant';
import { notify } from './connections/lineNotify';

const console = require('./console')('AUDITOR');

const { IS_BITKUB_PREMIUM } = process.env;

let startBitkubWallet = {};
let startBinanceWallet = {};
let lotsize = {};
let tradeCoins = [];

function formatBinanceWallet(item) {
  const { free, locked, freeze } = item;
  return Number(free) + Number(locked) + Number(freeze);
}

function getTradeCoins() {
  const tradeCoins = [];
  Object.entries(trackedCoin).forEach(([key, value]) => {
    if (value.trade) {
      tradeCoins.push(key);
    }
  });
  return tradeCoins;
}
function removeUntradeCoin(wallet) {
  const trade = {};
  tradeCoins.forEach((tradeCoin) => {
    trade[tradeCoin] = wallet[tradeCoin] || 0;
  });

  return trade;
}

async function getAndFormatBitkubWallet() {
  const rawBitkubWallet = await getBitkubBalance();
  const formatted = {};
  Object.entries(rawBitkubWallet).forEach(([key, value]) => {
    formatted[key] = value.available + value.reserved;
  });
  return removeUntradeCoin(formatted);
}
async function getAndFormatBinanceWallet() {
  const rawBinanceWallet = await getBinanceWallet();
  const formatted = indexBy(rawBinanceWallet, 'coin', formatBinanceWallet);
  return removeUntradeCoin(formatted);
}

async function ensureNoPositionLeft() {
  const bitkubWallet = await getAndFormatBitkubWallet();
  const binanceWallet = await getAndFormatBinanceWallet();

  console.log('current bitkubWallet:', bitkubWallet);
  console.log('current binanceWallet:', binanceWallet);

  if (tradeIsPlacingAskOrder() || tradeIsPlacingBidOrder()) return;

  tradeCoins.forEach(async (coinName) => {
    const { bkSymbol, binanceSymbol } = trackedCoin[coinName];
    const initialBitkubAmount = startBitkubWallet[coinName];
    console.log(`${coinName}: initialBitkubAmount >>`, initialBitkubAmount);
    const initialBinanceAmount = startBinanceWallet[coinName];
    console.log(`${coinName}: initialBinanceAmount >>`, initialBinanceAmount);

    const currentBitkubAmount = bitkubWallet[coinName];
    console.log(`${coinName}: currentBitkubAmount >>`, currentBitkubAmount);
    const currentBinanceAmount = binanceWallet[coinName];
    console.log(`${coinName}: currentBinanceAmount >>`, currentBinanceAmount);

    let totalSell;
    let totalBuy;
    if (IS_BITKUB_PREMIUM) {
      console.log('bitkub premium');
      totalSell = initialBitkubAmount - currentBitkubAmount;
      totalBuy = currentBinanceAmount - initialBinanceAmount;
      console.log(`${coinName}: sellAmount=${totalSell}, buyAmount=${totalBuy}`);

      if (totalSell - totalBuy >= lotsize[coinName]) {
        console.log(
          `${coinName}: position diff ${totalSell - totalBuy} exceeds ${lotsize[coinName]} `,
        );
        const amount = roundLotSize(coinName, totalSell - totalBuy);
        notify({
          message: `${coinName} position not 0 (sell=${totalSell}, buy=${totalBuy}), must bid ${binanceSymbol} ${amount}@market from binance`,
        });
        if (process.env.AUDIT_AUTO_REBALANCE_POSITION === true) {
          await placeBinanceBid(binanceSymbol, amount, 0, 'MARKET');
          console.log(
            `-- AUTO_REBALANCE -- placeBinanceBid: ${binanceSymbol}, ${amount}@marketprice`,
          );
        } else {
          console.log(
            `-- MANUAL_REBALANCE -- placeBinanceBid: ${binanceSymbol}, ${amount}@marketprice`,
          );
        }
      }
    } else {
      console.log('binance premium');
      totalSell = initialBinanceAmount - currentBinanceAmount;
      totalBuy = currentBitkubAmount - initialBitkubAmount;
      console.log(`${coinName}: sellAmount=${totalSell}, buyAmount=${totalBuy}`);
      if (totalSell - totalBuy >= lotsize[coinName]) {
        console.log(
          `${coinName}: position diff ${totalSell - totalBuy} exceeds ${lotsize[coinName]} `,
        );
        const amount = roundLotSize(coinName, totalSell - totalBuy);
        const fiatAmount = calculateFiatAmount(coinName, amount);
        notify({
          message: `${coinName} position not 0 (sell=${totalSell}, buy=${totalBuy}), must bid ${bkSymbol} ${fiatAmount}[THB]@market from binance`,
        });
        if (process.env.AUDIT_AUTO_REBALANCE_POSITION === true) {
          await placeBitkubBid(bkSymbol, fiatAmount, 0, 'MARKET');
          console.log(
            `-- AUTO_REBALANCE -- placeBitkubBid: ${bkSymbol}, ${fiatAmount}[THB]@marketprice`,
          );
        } else {
          console.log(
            `-- MANUAL_REBALANCE -- placeBitkubBid: ${bkSymbol}, ${fiatAmount}[THB]@marketprice`,
          );
        }
      }
    }
  });
}

async function getBinanceLotSize() {
  const lotsize = {};
  const binanceExchangeInfo = await getExchangeInfo();
  Object.entries(trackedCoin).forEach(([key, value]) => {
    const { trade, binanceSymbol } = value;
    if (!trade) return;

    const coinInfo = binanceExchangeInfo.symbols.find((item) => item.symbol === binanceSymbol);
    const coinLotsize = coinInfo.filters.find((filter) => filter.filterType === 'LOT_SIZE');
    lotsize[key] = Number(coinLotsize.minQty);
  });

  return lotsize;
}

async function notifyIfPriceDiff() {
  const threshold = Number(process.env.AUDIT_PRICE_DIFF_THRESHOLD);
  tradeCoins.forEach(async (tradeCoin) => {
    const { bkSymbol, binanceSymbol } = trackedCoin[tradeCoin];
    const bitkubAskOrders = await getBitkubAskOrders(bkSymbol, 1);
    const bitkubLowestAsk = bitkubAskOrders[0][3];
    const binanceAskOrders = await getBinanceAskOrders(binanceSymbol, 1);
    const binanceLowestAskUsd = binanceAskOrders[0].price;
    const binanceLowestAskThb = binanceLowestAskUsd * Number(process.env.USDTHB);
    const diff = Math.abs(bitkubLowestAsk - binanceLowestAskThb);
    const pdiff = (diff / Math.min(bitkubLowestAsk, binanceLowestAskThb)) * 100;
    console.log(`[PRICEDIFF(${tradeCoin})] Bitkub lowest ask price: ${bitkubLowestAsk}`);
    console.log(
      `[PRICEDIFF(${tradeCoin})] Binance lowest ask price: ${binanceLowestAskThb.toFixed(
        2,
      )}(${Number(binanceLowestAskUsd).toFixed(2)}(USD))`,
    );
    console.log(`[PRICEDIFF(${tradeCoin})] Price diff: ${pdiff.toFixed(2)}%`);
    if (pdiff > threshold) {
      notify({
        message: `[PRICEDIFF(${tradeCoin})] bitkub: ${bitkubLowestAsk}, binance: ${binanceLowestAskThb.toFixed(
          2,
        )}, diff: ${pdiff.toFixed(2)}%, threshold: ${threshold}%`,
      });
    }
  });
}

export default async function startAuditor() {
  const { AUDIT_INTERVAL } = process.env;
  tradeCoins = getTradeCoins();
  startBitkubWallet = await getAndFormatBitkubWallet();
  startBinanceWallet = await getAndFormatBinanceWallet();
  lotsize = await getBinanceLotSize();

  console.log(`Auditor start with audit interval ${AUDIT_INTERVAL}`);
  console.log('initialBitkubWallet:', startBitkubWallet);
  console.log('initialBinanceWallet:', startBinanceWallet);
  console.log('lotsize', lotsize);

  setInterval(() => {
    ensureNoPositionLeft();
    notifyIfPriceDiff();
  }, AUDIT_INTERVAL);
}
