import {
  cancelOrder as cancelBinanceOrder,
  placeBid as placeBinanceBid,
  placeAsk as placeBinanceAsk,
} from './connections/binance';
import {
  cancelOrder as cancelBitkubOrder,
  placeBid as placeBitkubBid,
  placeAsk as placeBitkubAsk,
} from './connections/bitkub';
import trackedCoin from './constant';

import {ActionFactory} from './tests/action';
import {State} from './state';
import {dispatchAction} from './tests/store';

const console = require('./console')('TRADE');

const isBitkubPremium = process.env.IS_BITKUB_PREMIUM === 'true';
const RATE_DECIMAL = 2;
const USDTHB = Number(process.env.USDTHB);
const profitMargin = Number(process.env.PROFIT_MARGIN);
const maxTradingAmount = Number(process.env.MAX_TRADE_AMOUNT);

const bkActionFactory = new ActionFactory('bitkub');
const binanceActionFactory = new ActionFactory('binance');

// per-coin or global?
// let currentTradingAmount = 0;

const allStates = {};

export function initState(coinName, coinInfo, bkBalance, binanceBalance){
  let curCoinState = new State(coinInfo, bkBalance, binanceBalance);
  allStates[coinName] = curCoinState;
}

export function logState(){
  console.log(allStates);
}

export function roundLotSize(coinName, amt) {
  const { coinInfo } = allStates[coinName].orderInfo;
  const lotSize = coinInfo.filters.find((filter) => filter.filterType === 'LOT_SIZE');
  const decimal = Math.log10(1 / Number(lotSize.stepSize));
  let amount = amt < lotSize.minQty ? 0 : amt;
  amount = amount.toFixed(decimal > 0 ? decimal : 0);
  return amount;
}

const filterAskOrderLowerThanHighestBid = (highestBidRate) => (askOrder) =>
  askOrder.rate > highestBidRate;

// Calculate amount to buy from existing askOrders arrays that still has average price not higher than targetPrice
// TODO: Handle partial ask order match
function calculateTradeAmount(coinName, targetRate, askOrders) {
  let accumAmount = 0;
  let averageAskRate;
  let previousAverageAskRate;
  console.log(
    `Calculate trade amount for max target bid rate : ${targetRate.toFixed(RATE_DECIMAL)}`,
  );
  // eslint-disable-next-line no-plusplus
  for (let i = 0; i < askOrders.length; i++) {
    const { rate, amount } = askOrders[i];
    console.log(
      `Ask order ${i} rate ${rate.toFixed(RATE_DECIMAL)} amount ${roundLotSize(coinName, amount)}`,
    );
    if (typeof averageAskRate === 'undefined') {
      previousAverageAskRate = rate;
      averageAskRate = rate;
    } else {
      previousAverageAskRate = averageAskRate;
      averageAskRate = (averageAskRate * accumAmount + rate * amount) / (accumAmount + amount);
    }
    if (averageAskRate > targetRate) {
      averageAskRate = previousAverageAskRate;
      break;
    }
    accumAmount += amount;
  }
  if (averageAskRate) {
    console.log(
      `Average ask rate : ${averageAskRate.toFixed(RATE_DECIMAL)} => bid-ask difference : ${(
        targetRate - averageAskRate
      ).toFixed(RATE_DECIMAL)}`,
    );
  }
  accumAmount = roundLotSize(coinName, accumAmount);
  console.log(`Accumulate amount : ${accumAmount}`);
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

function getBookOrders(coinName) {
  if (isBitkubPremium) {
    return {
      highExchangeBidOrders: allStates[coinName].orderInfo.bkBidOrders,
      highExchangeAskOrders: allStates[coinName].orderInfo.bkAskOrders,
      lowExchangeBidOrders: allStates[coinName].orderInfo.binanceBidOrders,
      lowExchangeAskOrders: allStates[coinName].orderInfo.binanceAskOrders,
    };
  }
  return {
    highExchangeBidOrders: allStates[coinName].orderInfo.binanceBidOrders,
    highExchangeAskOrders: allStates[coinName].orderInfo.binanceAskOrders,
    lowExchangeBidOrders:  allStates[coinName].orderInfo.bkBidOrders,
    lowExchangeAskOrders:  allStates[coinName].orderInfo.bkAskOrders,
  };
}

export function calculateFiatAmount(coinName, coinAmount) {
  const { lowExchangeAskOrders:askOrders } = getBookOrders(coinName);
  const bids = [];
  let fiatAmount = 0;
  let currentOrder = 0;
  let remainingAmount = coinAmount;
  while (remainingAmount > 0 && currentOrder < askOrders.length) {
    const amount = Math.min(remainingAmount, askOrders[currentOrder].amount);
    const { rate } = askOrders[currentOrder];
    const vol = amount * rate;
    bids.push({ amount, rate, vol });
    fiatAmount += vol;
    remainingAmount -= amount;
    currentOrder += 1;
  }
  if (remainingAmount > 0) {
    const amount = remainingAmount;
    const { rate } = askOrders[askOrders.length - 1];
    const vol = amount * rate;
    bids.push({ amount, rate, vol });
    fiatAmount += vol;
  }
  console.log(
    `Calculate bid fiat amount for ${coinAmount} ${coinName} => ${fiatAmount} THB (${bids
      .map(({ amount, rate, vol }) => `${amount}@${rate}[${vol}]`)
      .join(', ')})`,
  );
  return fiatAmount;
}

export function calculateCoinAmount(coinName, fiatAmount) {
  const { lowExchangeAskOrders:askOrders } = getBookOrders(coinName);
  const bids = [];
  let coinAmount = 0;
  let currentOrder = 0;
  let remainingAmount = fiatAmount;
  while (remainingAmount > 0 && currentOrder < askOrders.length) {
    const { amount:orderAmount, rate } = askOrders[currentOrder];
    const vol =  Math.min(orderAmount * rate, remainingAmount);
    const amount = vol / rate;
    bids.push({ amount, rate, vol });
    coinAmount += amount;
    remainingAmount -= vol;
    currentOrder += 1;
  }
  if (remainingAmount > 0) {
    const vol = remainingAmount;
    const { rate } = askOrders[askOrders.length - 1];
    const amount = vol / rate;
    bids.push({ amount, rate, vol });
    coinAmount += amount;
  }
  console.log(
    `Calculate bid coin amount for ${fiatAmount} THB => ${coinAmount} ${coinName} (${bids
      .map(({ amount, rate, vol }) => `${amount}@${rate}[${vol}]`)
      .join(', ')})`,
  );
  return coinAmount;
}

export async function placeBidOrder(coinName, amt, rat, type = 'market') {
  const { bkSymbol, binanceSymbol } = trackedCoin[coinName];
  let result;
  allStates[coinName].isPlacingBidOrder = true;

  try {
    if (isBitkubPremium) {
      const price = Number(rat) / USDTHB;
      const amount = roundLotSize(coinName, amt);
      console.log(`Place binance bid order : ${binanceSymbol} ${amount}@${price}`);
      result = await placeBinanceBid(binanceSymbol, amount, price, type);
    } else {
      const price = Number(rat);
      const amount = roundLotSize(coinName, amt);
      const fiatAmount = calculateFiatAmount(coinName, amount);

      console.log(`Place bitkub bid order : ${bkSymbol} ${fiatAmount}[THB]@${price}`);
      result = await placeBitkubBid(bkSymbol, fiatAmount, price, type);
    }
    console.log(`Bid order has been placed`);
    console.log(result);
  } catch (error) {
    console.log(`Bid order faile with error : ${error}`);
  } finally {
    allStates[coinName].isPlacingBidOrder = false;
  }
}

function formatBitkubOrder([vol, rate, amount]) {
  return {
    vol, // vol
    rate, // rate
    amount, // amount
  };
}

function getMinNotional(coinName) {
  const { coinInfo } = allStates[coinName].orderInfo;
  const minNotional = coinInfo.filters.find((filter) => filter.filterType === 'MIN_NOTIONAL');
  return minNotional.minNotional;
}

async function checkOrderMatchQueue(coinName) {
  while (allStates[coinName].orderMatchQueue.length > 0) {
    const { sid, amt, rat } = allStates[coinName].orderMatchQueue.shift();
    if (allStates[coinName].orderInfo.order) {
      const { id } = allStates[coinName].orderInfo.order;
      console.log(`Order ID: ${id} Matched Order ID: ${sid}`);
      if (id === sid) {
        // Place match amount bid at market price on cheaper side
        const { coinInfo, order } = allStates[coinName].orderInfo;
        const lotSize = coinInfo.filters.find((filter) => filter.filterType === 'LOT_SIZE');
        order.amt -= amt;
        if (order.amt < lotSize.minQty) {
          console.log(`Order ID: ${id} has been fully matched => Unset order`);
          allStates[coinName].orderInfo.order = undefined;
        }
        const minNotional = getMinNotional(coinName);
        if (amt * rat < minNotional) {
          console.log(
            `Order ID: ${id} has been partially matched with too small notional : ${
              amt * rat
            }, Min notional ${minNotional} => Skip placing bid order`,
          );
        } else {
          // eslint-disable-next-line no-await-in-loop
          await placeBidOrder(coinName, amt, rat);
        }
      }
    }
  }
}

export async function cancelCurrentAskOrder(coinName) {
  const { binanceSymbol } = trackedCoin[coinName];
  const { order } = allStates[coinName].orderInfo;
  console.log(`Check current ask order to cancel : ${coinName}`);
  if (order) {
    try {
      const { hash } = order;
      allStates[coinName].isPlacingAskOrder = true;
      if (isBitkubPremium) {
        console.log(`Cancel bitkub ask order : ${coinName}`);
        await cancelBitkubOrder(hash);
      } else {
        console.log(`Cancel binance ask order : ${coinName}`);
        await cancelBinanceOrder(binanceSymbol);
      }
      console.log(`Ask order for ${coinName} has been canceled`);
      allStates[coinName].currentTradingAmount -= order.amt;
    } catch (error) {
      console.log(error);
    } finally {
      allStates[coinName].isPlacingAskOrder = false;
      checkOrderMatchQueue(coinName);
      allStates[coinName].orderInfo.order = undefined;
    }
  }
}

function calculateAdjustedAmount(coinName, amt, currentOrderAmount) {
  let coinBalance;
  let fiatAmount;
  if (isBitkubPremium) {
    coinBalance = allStates[coinName].orderInfo.bkBalance;
    fiatAmount = allStates["USDT"].orderInfo.binanceBalance / USDTHB;
                 // orderInfo.USDT.binanceBalance / USDTHB;
  } else {
    coinBalance = allStates[coinName].orderInfo.binanceBalance;
    fiatAmount = allStates["THB"].orderInfo.bkBalance;
                 // orderInfo.THB.bkBalance;
  }
  const recoverableAmount = calculateCoinAmount(coinName, fiatAmount);
  console.log(
    `Calculate adjusted amount for ${coinName}, Amount : ${amt}, Balance : ${coinBalance}, Recoverable Amount : ${recoverableAmount}, Trade limit remaining : ${
      maxTradingAmount - allStates[coinName].currentTradingAmount + currentOrderAmount
    }`,
  );
  const adjustedAmount = Math.min(
    maxTradingAmount - allStates[coinName].currentTradingAmount + currentOrderAmount,
    amt,
    coinBalance,
    recoverableAmount,
  );
  return roundLotSize(coinName, adjustedAmount);
}

export async function placeAskOrder(coinName, amt, rat, type = 'limit') {
  console.log(`Attempt to place ask order : ${coinName} for ${amt}@${rat}`);
  const { order } = allStates[coinName].orderInfo;
  const { bkSymbol, binanceSymbol } = trackedCoin[coinName];
  let adjustedAmount;
  if (order) {
    adjustedAmount = calculateAdjustedAmount(coinName, amt, order.amt);
    console.log(`Current ask order : ${coinName} for ${order.amt}@${order.rat}`);
    console.log(`Incoming ask order : ${coinName} for ${adjustedAmount}@${rat}`);
    if (order.amt !== adjustedAmount || order.rat !== rat) {
      await cancelCurrentAskOrder(coinName);
    }
  }
  try {
    if (allStates[coinName].orderInfo.order) {
      console.log(`Ask order for ${coinName} has already been placed. Skip placing new order`);
      return;
    }
    adjustedAmount = calculateAdjustedAmount(coinName, amt, 0);
    const minNotional = getMinNotional(coinName);
    if (
      Number.isNaN(adjustedAmount) ||
      adjustedAmount === 0 ||
      adjustedAmount * rat < minNotional
    ) {
      console.log(
        `Invalid adjusted amount : ${adjustedAmount}, Notional : ${
          adjustedAmount * rat
        }, Min notional : ${minNotional}`,
      );
      return;
    }
    allStates[coinName].currentTradingAmount += Number(adjustedAmount);
    allStates[coinName].isPlacingAskOrder = true;
    allStates[coinName].matchCount += 1;
    console.log(`Match Count (${coinName}): ${allStates[coinName].matchCount}`);
    let result;
    if (isBitkubPremium) {
      console.log(`Place bitkub ask order : ${coinName} for ${adjustedAmount}@${rat}`);
      result = await placeBitkubAsk(bkSymbol, adjustedAmount, rat, type);
    } else {
      console.log(`Place binance ask order : ${coinName} for ${adjustedAmount}@${rat}`);
      result = await placeBinanceAsk(binanceSymbol, adjustedAmount, rat, type);
    }
    console.log(`Ask order for ${coinName} has been placed`);
    console.log(result);
    allStates[coinName].isPlacingAskOrder = false;
    allStates[coinName].orderInfo.order = result;
    checkOrderMatchQueue(coinName);
  } catch (error) {
    console.log(error);
    allStates[coinName].isPlacingAskOrder = false;
    checkOrderMatchQueue(coinName);
  }
}

async function onOrderBookChangeHandler(coinName) {
  if (allStates[coinName].isPlacingAskOrder || allStates[coinName].isPlacingBidOrder) return;

  let tradedAtHighestBid = false;
  const {
    highExchangeBidOrders,
    highExchangeAskOrders,
    lowExchangeAskOrders,
    lowExchangeBidOrders,
  } = getBookOrders(coinName);

  const { order } = allStates[coinName].orderInfo;

  const filteredLowExchangeAskOrders =
    lowExchangeBidOrders.length > 0
      ? lowExchangeAskOrders.filter(filterAskOrderLowerThanHighestBid(lowExchangeBidOrders[0].rate))
      : lowExchangeAskOrders;
  if (highExchangeBidOrders.length > 0) {
    // Check if selling at high exchange highest bid rate and buying at low exchange average ask rate will make profit
    const { rate: askRate, amount } = highExchangeBidOrders[0];
    const availAmount = roundLotSize(coinName, amount);
    // Must not bid higher than this rate in order to get target profit margin
    const maxBidRateLimit = askRate * (1 - profitMargin);
    // Calculate amount that will give average bid rate lower than or equal maxBidRateLimit
    console.log(
      `Test high exchange highest bid rate : ${askRate.toFixed(RATE_DECIMAL)} => max bid rate for ${
        profitMargin * 100
      }% profit : ${maxBidRateLimit.toFixed(RATE_DECIMAL)}`,
    );
    const tradeAmount = calculateTradeAmount(
      coinName,
      maxBidRateLimit,
      filteredLowExchangeAskOrders,
    );
    if (tradeAmount > 0) {
      tradedAtHighestBid = true;
      console.log(`High exchange first bid order amount : ${availAmount}`);
      await placeAskOrder(coinName, Math.min(availAmount, tradeAmount), askRate, 'limit');
    }
  }
  if (!tradedAtHighestBid && highExchangeAskOrders.length > 0) {
    const { rate: askRate } = highExchangeAskOrders[0];
    let discountedAskRate;
    if (order && askRate.toFixed(RATE_DECIMAL) === order.rat.toFixed(RATE_DECIMAL))
      discountedAskRate = askRate;
    else discountedAskRate = askRate - 0.01;
    const maxBidRateLimit = discountedAskRate * (1 - profitMargin);
    // Calculate amount that will give average bid rate lower than or equal maxBidRateLimit
    console.log(
      `Test high exchange discounted lowest ask rate : ${discountedAskRate.toFixed(
        RATE_DECIMAL,
      )} => max bid rate for ${profitMargin * 100}% profit : ${maxBidRateLimit.toFixed(
        RATE_DECIMAL,
      )}`,
    );
    const tradeAmount = calculateTradeAmount(
      coinName,
      maxBidRateLimit,
      filteredLowExchangeAskOrders,
    );
    await placeAskOrder(coinName, tradeAmount, discountedAskRate, 'limit');
  }
}

export function getBitkubOrderbookChangeHandler(coinName) {
  return async (change) => {
    console.log(`On Bitkub order changed : ${coinName}`);
    const changeObj = JSON.parse(change);
    const { event, data } = changeObj;
    if (event === 'bidschanged') {
      allStates[coinName].orderInfo.bkBidOrders = data.map((order) => formatBitkubOrder(order));
    } else if (event === 'askschanged') {
      allStates[coinName].orderInfo.bkAskOrders = data.map((order) => formatBitkubOrder(order));
    } else {
      const [, bidOrders, askOrders] = data;
      allStates[coinName].orderInfo.bkBidOrders = bidOrders.map((order) => formatBitkubOrder(order));
      allStates[coinName].orderInfo.bkAskOrders = askOrders.map((order) => formatBitkubOrder(order));
    }

    let curState = allStates[coinName]; // need deep copy!
    dispatchAction(curState, bkActionFactory.create4mReq(changeObj));
    onOrderBookChangeHandler(coinName);
  };
}

export function getBinanceOrderbookChangeHandler(coinName) {
  return async (change) => {
    console.log(`On Binance order changed : ${coinName}`);
    console.log(`Format Binance order at USDTHB rate: ${USDTHB}`);
    const { bids, asks } = change;
    allStates[coinName].orderInfo.binanceBidOrders = bids.map((bid) => formatBinanceOrder(bid));
    allStates[coinName].orderInfo.binanceAskOrders = asks.map((ask) => formatBinanceOrder(ask));

    let curState = allStates[coinName]; // need deep copy!
    dispatchAction(curState, binanceActionFactory.create4mReq(change));
    onOrderBookChangeHandler(coinName);
  };
}

export function getOrderMatchListener(coinName) {
  return async (data) => {
    let sid;
    let amt;
    let rat;
    if (isBitkubPremium) {
      const parsed = JSON.parse(data);
      sid = parsed.sid;
      amt = parsed.amt;
      rat = parsed.rat;
    } else {
      sid = data.sellerOrderId;
      amt = Number(data.quantity);
      rat = Number(data.price) * USDTHB;
    }
    console.log(`On order matched : ${coinName}, sid ${sid}, amt ${amt}, rat ${rat}`);
    allStates[coinName].orderMatchQueue.push({ sid, amt, rat });
    if (!allStates[coinName].isPlacingAskOrder) {
      checkOrderMatchQueue(coinName);
    }
  };
}

export const tradeIsPlacingAskOrder = (coinName) => allStates[coinName].isPlacingAskOrder;
export const tradeIsPlacingBidOrder = (coinName) => allStates[coinName].isPlacingBidOrder;
