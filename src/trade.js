import { placeBid } from './connections/binance';
import { cancelOrder, placeAsk } from './connections/bitkub';
import constant from './constant.json';

const profitMargin = 0.01;
const USDTHB = 32;

const orderInfo = {};

export function initOrderInfo(coinName, bkBalance, binanceBalance) {
  orderInfo[coinName] = {
    bkBalance,
    bkBidOrders: [],
    bkAskOrders: [],
    binanceBalance,
    binanceBidOrders: [],
    binanceAskOrders: [],
    order: {
      // sym,
      // amt,
      // rat,
      // typ,
      // hash,
    },
  };
}

export function logOrderInfo() {
  console.log(orderInfo);
}

// Calculate amount to buy from existing askOrders arrays that still has average price not higher than targetPrice
// TODO: Handle partial ask order match
export function calculateTradeAmount(targetRate, askOrders) {
  let accumAmount = 0;
  let averageAskRate;
  // eslint-disable-next-line no-plusplus
  for (let i = 0; i < askOrders.length; i++) {
    const { rate, amount } = askOrders[i];
    if (typeof averageAskRate === 'undefined') {
      averageAskRate = rate;
    } else {
      averageAskRate = (averageAskRate * accumAmount + rate * amount) / (accumAmount + amount);
    }
    if (averageAskRate > targetRate) {
      return accumAmount;
    }
    accumAmount += amount;
  }
  return accumAmount;
}

export function formatBitkubOrder([vol, rate, amount]) {
  return {
    vol, // vol
    rate, // rate
    amount, // amount
  };
}

export async function placeBitkubOrder(coinName, amt, rat, type = 'limit') {
  const { order } = orderInfo[coinName];
  if (order.hash && (order.amt !== amt || order.rat !== rat)) {
    await cancelOrder(order.hash);
    orderInfo[coinName].order = undefined;
  }
  try {
    const { bkSymbol, bkBalance } = constant[coinName];
    if (bkBalance > 0) {
      // Cannot place ask more than available balance
      const result = await placeAsk(bkSymbol, Math.min(amt, bkBalance), rat, type);
      orderInfo[coinName].order = result;
    }
  } catch (error) {
    console.log(error);
  }
}

export function getBitkubOrderbookChangeHandler(coinName) {
  return async function onBitkubOrderbookChangeHandler(change) {
    // Update latest order book to orderInfo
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

    let tradedAtHighestBid = false;
    if (orderInfo[coinName].bkBidOrders.length > 0) {
      // Check if selling at highest bk bid rate and buying at lowest binance rate will make profit
      const { rate: askRate, amount: availAmount } = orderInfo[coinName].bkBidOrders[0];
      // Must not bid higher than this rate in order to get target profit margin
      const maxBidRateLimit = askRate * (1 - profitMargin);

      // Calculate amount that will give average bid rate lower than or equal maxBidRateLimit
      const tradeAmount = calculateTradeAmount(
        maxBidRateLimit,
        orderInfo[coinName].binanceAskOrders,
      );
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
      const tradeAmount = calculateTradeAmount(
        maxBidRateLimit,
        orderInfo[coinName].binanceAskOrders,
      );
      if (tradeAmount > 0) {
        await placeBitkubOrder(coinName, tradeAmount, discountedAskRate, 'limit');
      }
    }
  };
}

export function formatBinanceOrder({ price, quantity }) {
  const thbprice = Number(price) * USDTHB;
  const nquantity = Number(quantity);
  return {
    vol: thbprice * nquantity, // vol
    rate: thbprice, // rate
    amount: Number(quantity), // amount
  };
}

export function getBinanceOrderbookChangeHandler(coinName) {
  return async function onBinanceOrderbookChange(change) {
    // Update latest order book to orderInfo
    const { bidDepth, askDepth } = change;
    orderInfo[coinName].binanceBidOrders = bidDepth.map((bid) => formatBinanceOrder(bid));
    orderInfo[coinName].binanceAskOrders = askDepth.map((ask) => formatBinanceOrder(ask));

    let tradedAtHighestBid = false;
    if (orderInfo[coinName].bkBidOrders.length > 0) {
      // Check if selling at highest bk bid rate and buying at lowest binance rate will make profit
      const { rate: askRate, amount: availAmount } = orderInfo[coinName].bkBidOrders[0];
      // Must not bid higher than this rate in order to get target profit margin
      const maxBidRateLimit = askRate * (1 - profitMargin);

      // Calculate amount that will give average bid rate lower than or equal maxBidRateLimit
      const tradeAmount = calculateTradeAmount(
        maxBidRateLimit,
        orderInfo[coinName].binanceAskOrders,
      );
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
      const tradeAmount = calculateTradeAmount(
        maxBidRateLimit,
        orderInfo[coinName].binanceAskOrders,
      );
      if (tradeAmount > 0) {
        await placeBitkubOrder(coinName, tradeAmount, discountedAskRate, 'limit');
      }
    }
  };
}

export function onAskOrderMatch(coinName, parsed) {
  // Place-Bid at match.amount at market price
  const { binanceSymbol } = constant[coinName];
  const { amt, rat } = parsed;
  console.log(binanceSymbol);
  console.log(amt);
  console.log(Number(rat) / USDTHB);
  placeBid(binanceSymbol, amt, Number(rat) / USDTHB, 'LIMIT');
}

export function getOrderMatchListener(coinName) {
  return function orderMatchListener(data) {
    const parsed = JSON.parse(data);
    if (orderInfo[coinName].order) {
      const { id } = orderInfo[coinName].order;
      // if (id === parsed.sid) {
      onAskOrderMatch(coinName, parsed);
      // }
    }
  };
}
