import { getWallet as getBitkubWallet, placeBid as placeBitkubBid } from './connections/bitkub';
import {
  getWallet as getBinanceWallet,
  placeBid as placeBinanceBid,
  getExchangeInfo,
} from './connections/binance';
import {
  roundLotSize,
  calcFiatAmount,
  tradeIsPlacingBidOrder,
  tradeIsPlacingAskOrder,
} from './trade';
import { indexBy } from './helpers/array';
import trackedCoin from './constant';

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
  Object.entries(wallet).forEach(([key, value]) => {
    if (tradeCoins.includes(key)) {
      trade[key] = value;
    }
  });

  return trade;
}

async function getAndFormatBitkubWallet() {
  const rawBitkubWallet = await getBitkubWallet();
  return removeUntradeCoin(rawBitkubWallet);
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
        // await placeBinanceBid(binanceSymbol, amount, 0, 'MARKET');
        console.log(`Adjust by placeBinanceBid: ${binanceSymbol}, ${amount}@marketprice`);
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
        const fiatAmount = calcFiatAmount(coinName, amount);
        // await placeBitkubBid(bkSymbol, fiatAmount, 0, 'MARKET');
        console.log(`Adjust by placeBitkubBid: ${bkSymbol}, ${fiatAmount}[THB]@marketprice`);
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
  }, AUDIT_INTERVAL);
}
