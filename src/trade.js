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

import { createActionFromPayload, ActionType } from './action';
import { dispatch, getState, getAllCurrentTradingAmount } from './store';

const console = require('./console')('TRADE');

const isBitkubPremium = process.env.IS_BITKUB_PREMIUM === 'true';
// TODO change to rate decimal for each individual coin
const RATE_DECIMAL = 6;
const USDTHB = Number(process.env.USDTHB);
const profitMargin = Number(process.env.PROFIT_MARGIN);
const maxTradingAmount = Number(process.env.MAX_TRADE_AMOUNT);

export function floorLotSize(coinName, amt) {
  const { coinInfo } = getState(coinName);
  const lotSize = coinInfo.filters.find((filter) => filter.filterType === 'LOT_SIZE');
  const decimal = Math.log10(1 / Number(lotSize.stepSize));
  let amount = amt < lotSize.minQty ? 0 : amt;
  amount = Math.floor(amount * 10 ** decimal) / 10 ** decimal;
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
      `Ask order ${i} rate ${rate.toFixed(RATE_DECIMAL)} amount ${floorLotSize(coinName, amount)}`,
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
  accumAmount = floorLotSize(coinName, accumAmount);
  console.log(`Accumulate amount : ${accumAmount}`);
  return accumAmount;
}

function getBookOrders(coinName) {
  if (isBitkubPremium) {
    return {
      highExchangeBidOrders: getState(coinName).orderInfo.bitkubBidOrders,
      highExchangeAskOrders: getState(coinName).orderInfo.bitkubAskOrders,
      lowExchangeBidOrders: getState(coinName).orderInfo.binanceBidOrders,
      lowExchangeAskOrders: getState(coinName).orderInfo.binanceAskOrders,
    };
  }
  return {
    highExchangeBidOrders: getState(coinName).orderInfo.binanceBidOrders,
    highExchangeAskOrders: getState(coinName).orderInfo.binanceAskOrders,
    lowExchangeBidOrders: getState(coinName).orderInfo.bitkubBidOrders,
    lowExchangeAskOrders: getState(coinName).orderInfo.bitkubAskOrders,
  };
}

export function calculateFiatAmount(coinName, coinAmount) {
  console.log(`Start calculate bid fiat amount for ${coinAmount} ${coinName} => THB`);
  const { lowExchangeAskOrders: askOrders } = getBookOrders(coinName);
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
  if (remainingAmount > 0 && askOrders.length > 0) {
    const amount = remainingAmount;
    const { rate } = askOrders[askOrders.length - 1];
    const vol = amount * rate;
    bids.push({ amount, rate, vol });
    fiatAmount += vol;
  }
  console.log(
    `Calculate bid fiat amount for ${coinAmount} ${coinName} => ${fiatAmount} THB (${bids
      .map(({ amount, rate, vol }) => `${amount}@${rate}[vol:${vol}]`)
      .join(', ')})`,
  );
  return fiatAmount;
}

export function calculateCoinAmount(coinName, fiatAmount) {
  console.log(`Start calculate bid coin amount for ${fiatAmount} THB => ${coinName}`);
  const { lowExchangeAskOrders: askOrders } = getBookOrders(coinName);
  const bids = [];
  let coinAmount = 0;
  let currentOrder = 0;
  let remainingAmount = fiatAmount;
  while (remainingAmount > 0 && currentOrder < askOrders.length) {
    const { amount: orderAmount, rate } = askOrders[currentOrder];
    const vol = Math.min(orderAmount * rate, remainingAmount);
    const amount = vol / rate;
    bids.push({ amount, rate, vol });
    coinAmount += amount;
    remainingAmount -= vol;
    currentOrder += 1;
  }
  if (remainingAmount > 0 && askOrders.length > 0) {
    const vol = remainingAmount;
    const { rate } = askOrders[askOrders.length - 1];
    const amount = vol / rate;
    bids.push({ amount, rate, vol });
    coinAmount += amount;
  }
  console.log(
    `Calculate bid coin amount for ${fiatAmount} THB => ${coinAmount} ${coinName} (${bids
      .map(({ amount, rate, vol }) => `${amount}@${rate}[vol:${vol}]`)
      .join(', ')})`,
  );
  return coinAmount;
}

export async function placeBidOrder(coinName, amt, rat, type = 'market') {
  const { bitkubSymbol, binanceSymbol } = trackedCoin[coinName];
  let result;

  try {
    dispatch(coinName, createActionFromPayload(ActionType.PLACEBID_START, {}));

    if (isBitkubPremium) {
      const price = Number(rat);
      const amount = floorLotSize(coinName, amt);
      console.log(`Place binance bid order : ${binanceSymbol} ${amount}@${price}`);
      result = await placeBinanceBid(binanceSymbol, amount, price, type);
    } else {
      const price = Number(rat);
      const amount = floorLotSize(coinName, amt);
      const fiatAmount = calculateFiatAmount(coinName, amount);

      console.log(`Place bitkub bid order : ${bitkubSymbol} ${fiatAmount}[THB]@${price}`);
      result = await placeBitkubBid(bitkubSymbol, fiatAmount, price, type);
    }
    console.log(`Bid order has been placed`);
    console.log(result);
  } catch (error) {
    console.log(`Bid order faile with error : ${error}`);
    dispatch(coinName, createActionFromPayload(ActionType.PLACEBID_FAILED, {}));
  } finally {
    dispatch(coinName, createActionFromPayload(ActionType.PLACEBID_SETTLED, {}));
  }
}

function getMinNotional(coinName) {
  const { coinInfo } = getState(coinName);
  const filter = coinInfo.filters.find((filter) => filter.filterType === 'MIN_NOTIONAL');
  return filter.minNotional;
}

function getTickSize(coinName) {
  const tickStep = trackedCoin[coinName].tickSize ? trackedCoin[coinName].tickSize : 1;
  if (isBitkubPremium) {
    return tickStep * (trackedCoin[coinName].tickSize ? trackedCoin[coinName].tickSize : 0.01);
  }
  const { coinInfo } = getState(coinName);
  const filter = coinInfo.filters.find((filter) => filter.filterType === 'PRICE_FILTER');
  return tickStep * filter.tickSize * USDTHB;
}

async function checkOrderMatchQueue(coinName) {
  while (getState(coinName).orderMatchQueue.length > 0) {
    const { sid, amt, rat } = getState(coinName).orderMatchQueue[0];
    dispatch(coinName, createActionFromPayload(ActionType.ORDERMATCHED_REMOVEQ, {}));

    if (getState(coinName).orderInfo.order) {
      const { id } = getState(coinName).orderInfo.order;
      console.log(`Order ID: ${id} Matched Order ID: ${sid}`);
      if (id === sid) {
        // Place match amount bid at market price on cheaper side
        const { coinInfo } = getState(coinName);
        const { order } = getState(coinName).orderInfo;
        const lotSize = coinInfo.filters.find((filter) => filter.filterType === 'LOT_SIZE');
        order.amt -= amt;
        if (order.amt < lotSize.minQty) {
          console.log(`Order ID: ${id} has been fully matched => Unset order`);

          dispatch(coinName, createActionFromPayload(ActionType.ORDERMATCHED_UNSETORDER, {}));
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
  const { order } = getState(coinName).orderInfo;
  console.log(`Check current ask order to cancel : ${coinName}`);
  if (order) {
    try {
      dispatch(coinName, createActionFromPayload(ActionType.CANCELASK_START, {}));

      const { hash } = order;
      if (isBitkubPremium) {
        console.log(`Cancel bitkub ask order : ${coinName}`);
        await cancelBitkubOrder(hash);
      } else {
        console.log(`Cancel binance ask order : ${coinName}`);
        await cancelBinanceOrder(binanceSymbol);
      }
    } catch (error) {
      console.log(error);
      dispatch(coinName, createActionFromPayload(ActionType.CANCELASK_FAILED, {}));
    } finally {
      console.log(`Ask order for ${coinName} has been canceled`);
      dispatch(coinName, createActionFromPayload(ActionType.CANCELASK_SETTLED, { order }));
      checkOrderMatchQueue(coinName);
      dispatch(coinName, createActionFromPayload(ActionType.CANCELASK_SETTLED0, {}));
    }
  }
}

function calculateAdjustedAmount(coinName, amt, currentOrderAmount) {
  let coinBalance;
  let fiatAmount;
  if (isBitkubPremium) {
    const { binanceSymbol } = trackedCoin[coinName];
    coinBalance = getState(coinName).orderInfo.bitkubBalance;
    fiatAmount =
      getState(binanceSymbol.slice(binanceSymbol.length - 4)).orderInfo.binanceBalance * USDTHB;
  } else {
    coinBalance = getState(coinName).orderInfo.binanceBalance;
    fiatAmount = getState('THB').orderInfo.bitkubBalance;
  }
  const recoverableAmount = calculateCoinAmount(coinName, fiatAmount);
  console.log(
    `Calculate adjusted amount for ${coinName}, Amount : ${amt}, Balance : ${coinBalance}, Recoverable Amount : ${recoverableAmount}, Trade limit remaining : ${
      maxTradingAmount - getAllCurrentTradingAmount() + currentOrderAmount
    }`,
  );
  const adjustedAmount = Math.min(
    maxTradingAmount - getAllCurrentTradingAmount() + currentOrderAmount,
    amt,
    coinBalance,
    recoverableAmount,
  );
  return floorLotSize(coinName, adjustedAmount);
}

export async function placeAskOrder(coinName, amt, rat, type = 'limit') {
  console.log(`Attempt to place ask order : ${coinName} for ${amt}@${rat}`);
  const { order } = getState(coinName).orderInfo;
  const { bitkubSymbol, binanceSymbol } = trackedCoin[coinName];
  let adjustedAmount;
  if (order) {
    adjustedAmount = calculateAdjustedAmount(coinName, amt, order.amt);
    console.log(`Current ask order : ${coinName} for ${order.amt}@${order.rat}`);
    console.log(`Incoming ask order : ${coinName} for ${adjustedAmount}@${rat}`);
    if (order.amt !== adjustedAmount || order.rat !== rat) {
      await cancelCurrentAskOrder(coinName);
    }
  }

  if (getState(coinName).orderInfo.order) {
    console.log(`Ask order for ${coinName} has already been placed. Skip placing new order`);
    return;
  }
  adjustedAmount = calculateAdjustedAmount(coinName, amt, 0);
  const minNotional = getMinNotional(coinName);
  if (Number.isNaN(adjustedAmount) || adjustedAmount === 0 || adjustedAmount * rat < minNotional) {
    console.log(
      `Invalid adjusted amount : ${adjustedAmount}, Notional : ${
        adjustedAmount * rat
      }, Min notional : ${minNotional}`,
    );
    return;
  }

  let result;
  try {
    dispatch(
      coinName,
      createActionFromPayload(ActionType.PLACEASK_START, { amount: adjustedAmount }),
    );
    console.log(`Match Count (${coinName}): ${getState(coinName).matchCount}`);
    if (isBitkubPremium) {
      console.log(`Place bitkub ask order : ${coinName} for ${adjustedAmount}@${rat}`);
      result = await placeBitkubAsk(bitkubSymbol, adjustedAmount, rat, type);
    } else {
      console.log(`Place binance ask order : ${coinName} for ${adjustedAmount}@${rat}`);
      result = await placeBinanceAsk(binanceSymbol, adjustedAmount, rat, type);
    }
  } catch (error) {
    console.log(error);
    dispatch(
      coinName,
      createActionFromPayload(ActionType.PLACEASK_FAILED, { amount: adjustedAmount }),
    );
    checkOrderMatchQueue(coinName);
  } finally {
    console.log(`Ask order for ${coinName} has been placed`);
    console.log(result);
    dispatch(coinName, createActionFromPayload(ActionType.PLACEASK_SETTLED, { order: result }));
    checkOrderMatchQueue(coinName);
  }
}

async function onOrderBookChangeHandler(coinName) {
  if (getState(coinName).isPlacingAskOrder || getState(coinName).isPlacingBidOrder) return;

  let tradedAtHighestBid = false;
  const {
    highExchangeBidOrders,
    highExchangeAskOrders,
    lowExchangeAskOrders,
    lowExchangeBidOrders,
  } = getBookOrders(coinName);

  const { order } = getState(coinName).orderInfo;

  const filteredLowExchangeAskOrders =
    lowExchangeBidOrders.length > 0
      ? lowExchangeAskOrders.filter(filterAskOrderLowerThanHighestBid(lowExchangeBidOrders[0].rate))
      : lowExchangeAskOrders;
  if (highExchangeBidOrders.length > 0) {
    // Check if selling at high exchange highest bid rate and buying at low exchange average ask rate will make profit
    const { rate: askRate, amount } = highExchangeBidOrders[0];
    const availAmount = floorLotSize(coinName, amount);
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
    const tickSize = getTickSize(coinName);
    if (order && askRate.toFixed(RATE_DECIMAL) === order.rat.toFixed(RATE_DECIMAL))
      discountedAskRate = askRate;
    // TODO change to single step for each individual coin
    else discountedAskRate = askRate - tickSize;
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
    const changeObj = JSON.parse(change);
    if (changeObj.event === 'global.ticker') return;
    console.log(`On Bitkub order changed : ${coinName}`);
    dispatch(coinName, createActionFromPayload(ActionType.BKBOOKCHANGE, changeObj));
    onOrderBookChangeHandler(coinName);
  };
}

export function getBinanceOrderbookChangeHandler(coinName) {
  return async (change) => {
    console.log(`On Binance order changed : ${coinName}`);
    console.log(`Format Binance order at USDTHB rate: ${USDTHB}`);
    dispatch(coinName, createActionFromPayload(ActionType.BIBOOKCHANGE, change));
    onOrderBookChangeHandler(coinName);
  };
}

export function getOrderMatchListener(coinName) {
  return async (data) => {
    data.forEach(({ sid, amt, rat }) => {
      console.log(`On order matched : ${coinName}, sid ${sid}, amt ${amt}, rat ${rat}`);
      dispatch(coinName, createActionFromPayload(ActionType.ORDERMATCHED_ADDQ, { sid, amt, rat }));
      if (!getState(coinName).isPlacingAskOrder) {
        checkOrderMatchQueue(coinName);
      }
    });
  };
}

export const tradeIsPlacingAskOrder = (coinName) => getState(coinName).isPlacingAskOrder;
export const tradeIsPlacingBidOrder = (coinName) => getState(coinName).isPlacingBidOrder;
