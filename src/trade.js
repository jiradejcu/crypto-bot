import { placeBid } from './connections/binance';
import { cancelOrder, placeAsk } from './connections/bitkub';
import trackedCoin from './constant.json';

const maxTradingAmount = 10;
let currentTradingAmount = 0;
let isPlacingBitkubOrder = false;
const orderMatchQueue = [];
const profitMargin = 0.01;
const USDTHB = 32.77;

const orderInfo = {};

export function initOrderInfo(coinName, coinInfo, bkBalance, binanceBalance) {
  orderInfo[coinName] = {
    coinInfo,
    bkBalance,
    bkBidOrders: [],
    bkAskOrders: [],
    binanceBalance,
    binanceBidOrders: [],
    binanceAskOrders: [],
    order: undefined,
  };
}

export function logOrderInfo() {
  console.log(orderInfo);
}

// Calculate amount to buy from existing askOrders arrays that still has average price not higher than targetPrice
// TODO: Handle partial ask order match
function calculateTradeAmount(targetRate, askOrders) {
  let accumAmount = 0;
  let averageAskRate;
  // eslint-disable-next-line no-plusplus
  for (let i = 0; i < askOrders.length; i++) {
    const { rate, amount } = askOrders[i];
    // console.log(`Ask Order ${i} rate ${rate.toFixed(2)} amount ${amount.toFixed(6)}`);
    if (typeof averageAskRate === 'undefined') {
      averageAskRate = rate;
    } else {
      averageAskRate = (averageAskRate * accumAmount + rate * amount) / (accumAmount + amount);
    }
    if (averageAskRate > targetRate) {
      break;
    }
    accumAmount += amount;
  }
  if (averageAskRate) console.log(`Average Ask Rate : ${averageAskRate.toFixed(2)}`);
  console.log(`Accumulate Amount : ${accumAmount.toFixed(6)}`);
  return accumAmount;
}

function formatBinanceOrder({ price, quantity }) {
  const thbprice = Number(price) * USDTHB;
  const nquantity = Number(quantity);
  return {
    vol: thbprice * nquantity, // vol
    rate: thbprice, // rate
    amount: nquantity, // amount
  };
}

function roundLotSize(coinName, amt) {
  const { coinInfo } = orderInfo[coinName];
  const lotSize = coinInfo.filters.find((filter) => filter.filterType === 'LOT_SIZE');
  const decimal = Math.log10(1 / Number(lotSize.stepSize));
  const amount = Number(amt.toFixed(decimal > 0 ? decimal : 0));
  return amount;
}

export async function placeBinanceOrder(coinName, amt, rat, type = 'MARKET') {
  const { binanceSymbol } = trackedCoin[coinName];
  const price = Number(rat) / USDTHB;
  const amount = roundLotSize(coinName, amt);
  console.log(`Place Binance bid order : ${binanceSymbol} ${amount}@${price}`);
  const result = await placeBid(binanceSymbol, amount, price, type);
  console.log(result);
}

function formatBitkubOrder([vol, rate, amount]) {
  return {
    vol, // vol
    rate, // rate
    amount, // amount
  };
}

async function checkOrderMatchQueue(coinName) {
  while (orderMatchQueue.length > 0) {
    const { sid, amt, rat } = orderMatchQueue.shift();
    if (orderInfo[coinName].order) {
      const { id } = orderInfo[coinName].order;
      console.log(`Order ID: ${id} Matched Order ID: ${sid}`);
      if (id === sid) {
        // Place match amount bid at market price on cheaper side
        orderInfo[coinName].order = undefined;
        // eslint-disable-next-line no-await-in-loop
        await placeBinanceOrder(coinName, amt, rat);
      }
    }
  }
}

export async function placeBitkubOrder(coinName, amt, rat, type = 'limit') {
  const { order } = orderInfo[coinName];
  if (order && (order.amt !== amt || order.rat !== rat)) {
    console.log(`Cancel Bitkub ask order : ${coinName}`);
    const { hash } = order;
    currentTradingAmount -= order.amt;
    orderInfo[coinName].order = undefined;
    await cancelOrder(hash);
  }
  try {
    const { bkSymbol } = trackedCoin[coinName];
    const { bkBalance } = orderInfo[coinName];
    if (bkBalance > 0) {
      const adjustedAmount = Math.min(
        maxTradingAmount - currentTradingAmount,
        Math.min(amt, bkBalance),
      );
      if (adjustedAmount === 0) return;
      console.log(`Place Bitkub ask order : ${coinName} for ${adjustedAmount}@${rat}`);
      currentTradingAmount += adjustedAmount;
      isPlacingBitkubOrder = true;
      const result = await placeAsk(bkSymbol, adjustedAmount, rat, type);
      console.log(`Bitkub ask order has been placed`);
      console.log(result);
      isPlacingBitkubOrder = false;
      orderInfo[coinName].order = result;
      checkOrderMatchQueue(coinName);
    }
  } catch (error) {
    console.log(error);
  }
}

async function onOrderBookChangeHandler(coinName) {
  let tradedAtHighestBid = false;
  if (orderInfo[coinName].bkBidOrders.length > 0) {
    // Check if selling at highest bk bid rate and buying at lowest binance rate will make profit
    const { rate: askRate, amount: availAmount } = orderInfo[coinName].bkBidOrders[0];
    // Must not bid higher than this rate in order to get target profit margin
    const maxBidRateLimit = askRate * (1 - profitMargin);
    // Calculate amount that will give average bid rate lower than or equal maxBidRateLimit
    console.log(`Test highest bid rate : ${askRate.toFixed(2)} => ${maxBidRateLimit.toFixed(2)}`);
    const tradeAmount = calculateTradeAmount(maxBidRateLimit, orderInfo[coinName].binanceAskOrders);
    if (tradeAmount > 0) {
      tradedAtHighestBid = true;
      await placeBitkubOrder(coinName, Math.min(availAmount, tradeAmount), askRate, 'limit');
    }
  }
  if (!tradedAtHighestBid && orderInfo[coinName].bkAskOrders.length > 0) {
    const { rate: askRate } = orderInfo[coinName].bkAskOrders[0];
    const discountedAskRate = askRate - 0.01;
    const maxBidRateLimit = discountedAskRate * (1 - profitMargin);
    // Calculate amount that will give average bid rate lower than or equal maxBidRateLimit
    console.log(
      `Test discounted lowest ask rate : ${discountedAskRate.toFixed(
        2,
      )} => ${maxBidRateLimit.toFixed(2)}`,
    );
    const tradeAmount = calculateTradeAmount(maxBidRateLimit, orderInfo[coinName].binanceAskOrders);
    if (tradeAmount > 0) {
      await placeBitkubOrder(coinName, tradeAmount, discountedAskRate, 'limit');
    }
  }
}

export function getBitkubOrderbookChangeHandler(coinName) {
  return async (change) => {
    console.log(`On Bitkub order changed : ${coinName}`);
    const { event, data } = JSON.parse(change);
    if (event === 'bidschanged') {
      orderInfo[coinName].bkBidOrders = data.map((order) => formatBitkubOrder(order));
    } else if (event === 'askschanged') {
      orderInfo[coinName].bkAskOrders = data.map((order) => formatBitkubOrder(order));
    } else {
      const [, bidOrders, askOrders] = data;
      orderInfo[coinName].bkBidOrders = bidOrders.map((order) => formatBitkubOrder(order));
      orderInfo[coinName].bkAskOrders = askOrders.map((order) => formatBitkubOrder(order));
    }
    onOrderBookChangeHandler(coinName);
  };
}

export function getBinanceOrderbookChangeHandler(coinName) {
  return async (change) => {
    console.log(`On Binance order changed : ${coinName}`);
    console.log(`Format Binance order at USDTHB rate: ${USDTHB}`);
    const { bids, asks } = change;
    orderInfo[coinName].binanceBidOrders = bids.map((bid) => formatBinanceOrder(bid));
    orderInfo[coinName].binanceAskOrders = asks.map((ask) => formatBinanceOrder(ask));
    onOrderBookChangeHandler(coinName);
  };
}

export function getOrderMatchListener(coinName) {
  return async (data) => {
    const { sid, amt, rat } = JSON.parse(data);
    console.log(`On order matched : ${coinName}, sid ${sid}, amt ${amt}, rat ${rat}`);
    orderMatchQueue.push({ sid, amt, rat });
    if (!isPlacingBitkubOrder) {
      checkOrderMatchQueue(coinName);
    }
  };
}
