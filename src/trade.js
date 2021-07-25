import { cancelOrder, placeAsk } from './connections/bitkub';
import constant from './constant.json';

const profitMargin = 0.01;
const USDTHB = 32;

const orderInfo = {
  ALPHA: {
    bkBidOrders: [],
    bkAskOrders: [],
    binanceAskOrders: [
      {
        rate: 100,
        amount: 10,
      },
      {
        rate: 101,
        amount: 8,
      },
    ],
    order: {
      // sym,
      // amt,
      // rat,
      // typ,
      // hash,
    },
    targetTradeAmount: 0.000001,
    targetTradePrice: 10,
    currentTradeAmount: 0,
    currentTradePrice: 0,
  },
  ETHUSDT: {
    targetTradeAmount: 0.000001,
    currentTradeAmount: 0,
  },
};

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
  }
  try {
    const { bkSymbol } = constant[coinName];
    const result = await placeAsk(bkSymbol, amt, rat, type);
    orderInfo[coinName].order = result;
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
      const { rate: askRate, availAmount } = orderInfo[coinName].bkBidOrders[0];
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
  return function onBinanceOrderbookChange(change) {
    // Update latest order book to orderInfo
    const { bidDepth, askDepth } = change;
    orderInfo[coinName].binanceBidOrders = bidDepth.map((bid) => formatBinanceOrder(bid));
    orderInfo[coinName].binanceAskOrders = askDepth.map((ask) => formatBinanceOrder(ask));

    // console.log(orderInfo[coinName]);
    // console.log(change.askDepth);
    // Calculate amount that still has x% margin
    // Compare new sale price/amount with existing orders
    // If differ from existing order
    // 1. Cancel order
    // 2. Place-Ask symbol, price, amount
    // const orderInfo = orderInfos[data.symbol];
    // console.log(orderInfo);
    // console.log(data);
    // if (data.askDepth.length > 0) {
    //   const sellPrice = data.askDepth[0].price;
    //   if (orderInfo.currentTradeAmount < orderInfo.targetTradeAmount) {
    //     const tradeAmount = orderInfo.targetTradeAmount;
    //     orderInfo.currentTradeAmount += tradeAmount;
    //     console.log(`submit sell order transaction : ${orderInfo.currentTradeAmount}`);
    //   }
    // }
    // console.log(data);
  };
}

export function onAskOrderMatch(data) {
  // Place-Bid at match.amount at market price
}
