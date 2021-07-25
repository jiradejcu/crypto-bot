const profitMargin = 0.01;
const symbol = 'BTCUSDT';

const orderInfos = {
  BTCUSDT: {
    askOrders: [
      {
        rate: 100,
        amount: 10,
      },
      {
        rate: 101,
        amount: 8,
      },
    ],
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

export function getBitkubHighestBidPrice(data) {
  return 19;
}
export function getBitkubLowestAskPrice(data) {
  return 20;
}

// Calculate amount to buy from existing askOrders arrays that still has average price not higher than targetPrice
// TODO: Handle partial ask order match
export function calculateTradeAmount(targetPrice, askOrders) {
  let amount = 0;
  let averageAskPrice;
  // eslint-disable-next-line no-plusplus
  for (let i = 0; i < askOrders.length; i++) {
    if (typeof averageAskPrice === 'undefined') {
      averageAskPrice = askOrders[i].rate;
    } else {
      averageAskPrice =
        (averageAskPrice * amount + askOrders[i].rate * askOrders[i].amount) /
        (amount + askOrders[i].amount);
    }
    if (averageAskPrice > targetPrice) {
      return amount;
    }
    amount += askOrders[i].amount;
  }
  return amount;
}

export function onBitkubOrderbookChange(data) {
  // If this is askchanged do nothing
  if (data.event === 'askschanged') {
    return;
  }
  // Get lower ask price
  const highestBid = getBitkubHighestBidPrice(data);
  // Calculate sale price
  const targetBidPrice = highestBid * (1 - profitMargin);

  // Calculate amount that still has x% margin
  let targetTradeAmount = calculateTradeAmount(targetBidPrice, orderInfos[symbol].askOrders);

  if (targetTradeAmount > 0) {
    // Save targetTradePrice and targetTradeAmount
    orderInfos[symbol].targetTradePrice = targetTradePrice;
    orderInfos[symbol].targetTradeAmount = targetTradeAmount;
    // Compare new sale price/amount with existing orders
    if (
      targetTradePrice !== orderInfos[symbol].currentTradePrice ||
      targetTradeAmount !== orderInfos[symbol].currentTradeAmount
    ) {
      // If differ from existing order
      // 1. Cancel order
      // 2. Place-Ask symbol, price, amount
    }
  } else {
    // Get lower ask price
    const lowestAsk = getBitkubLowestAskPrice(data);
    // Calculate sale price
    const targetBidPrice = (lowestAsk - 0.01) * (1 - profitMargin);

    // Calculate amount that still has x% margin
    targetTradeAmount = calculateTradeAmount(targetBidPrice, orderInfos[symbol].askOrders);
  }
}

export function onBinanceOrderbookChange(data) {
  // Calculate amount that still has x% margin
  // Compare new sale price/amount with existing orders
  // If differ from existing order
  // 1. Cancel order
  // 2. Place-Ask symbol, price, amount
  const orderInfo = orderInfos[data.symbol];
  console.log(orderInfo);
  console.log(data);
  if (data.askDepth.length > 0) {
    const sellPrice = data.askDepth[0].price;
    if (orderInfo.currentTradeAmount < orderInfo.targetTradeAmount) {
      const tradeAmount = orderInfo.targetTradeAmount;
      orderInfo.currentTradeAmount += tradeAmount;
      console.log(`submit sell order transaction : ${orderInfo.currentTradeAmount}`);
    }
  }
}

export function onAskOrderMatch(data) {
  // Place-Bid at match.amount at market price
}
