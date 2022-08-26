import State from './state';
import { ActionType } from './action';

import logger from './logger';

const USDTHB = Number(process.env.USDTHB);

const allStates = {};

export function getState(coinName) {
  return allStates[coinName];
}

export function getAllCurrentTradingAmount() {
  let allCurrentTradingAmount = 0;

  Object.keys(allStates).forEach((coinName) => {
    allCurrentTradingAmount += allStates[coinName].currentTradingAmount;
  });

  return allCurrentTradingAmount;
}

export function logState() {
  console.log(allStates);
}

function formatBitkubOrder([vol, rate, amount]) {
  return {
    vol, // vol
    rate, // rate
    amount, // amount
  };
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

export function dispatch(coinName, action) {
  // log before changing state
  const coinLogger = logger.child({ coin: coinName });
  coinLogger.info({
    action,
    state: allStates[coinName],
    cur_trade_amount: getAllCurrentTradingAmount(),
  });

  if (action.type === ActionType.INIT_STATE) {
    const curCoinState = new State(action.coinInfo, action.bitkubBalance, action.binanceBalance);
    allStates[coinName] = curCoinState;
  } else if (action.type === ActionType.BKBOOKCHANGE) {
    if (action.event === 'bidschanged') {
      allStates[coinName].orderInfo.bitkubBidOrders = action.data.map((order) =>
        formatBitkubOrder(order),
      );
    } else if (action.event === 'askschanged') {
      allStates[coinName].orderInfo.bitkubAskOrders = action.data.map((order) =>
        formatBitkubOrder(order),
      );
    } else if (action.event === 'tradeschanged') {
      const [, bidOrders, askOrders] = action.data;
      allStates[coinName].orderInfo.bitkubBidOrders = bidOrders.map((order) =>
        formatBitkubOrder(order),
      );
      allStates[coinName].orderInfo.bitkubAskOrders = askOrders.map((order) =>
        formatBitkubOrder(order),
      );
    }
  } else if (action.type === ActionType.BIBOOKCHANGE) {
    allStates[coinName].orderInfo.binanceBidOrders = action.bids.map((bid) =>
      formatBinanceOrder(bid),
    );
    allStates[coinName].orderInfo.binanceAskOrders = action.asks.map((ask) =>
      formatBinanceOrder(ask),
    );
  } else if (action.type === ActionType.PLACEASK_START) {
    allStates[coinName].isPlacingAskOrder = true;
    allStates[coinName].currentTradingAmount += action.amount;
    allStates[coinName].matchCount += 1;
  } else if (action.type === ActionType.PLACEASK_FAILED) {
    allStates[coinName].isPlacingAskOrder = false;
    allStates[coinName].currentTradingAmount -= action.amount;
  } else if (action.type === ActionType.PLACEASK_SETTLED) {
    allStates[coinName].isPlacingAskOrder = false;
    allStates[coinName].orderInfo.order = action.order;
  } else if (action.type === ActionType.PLACEBID_START) {
    allStates[coinName].isPlacingBidOrder = true;
  } else if (action.type === ActionType.PLACEBID_FAILED) {
    allStates[coinName].isPlacingBidOrder = false;
  } else if (action.type === ActionType.PLACEBID_SETTLED) {
    allStates[coinName].isPlacingBidOrder = false;
  } else if (action.type === ActionType.CANCELASK_START) {
    allStates[coinName].isPlacingAskOrder = true;
  } else if (action.type === ActionType.CANCELASK_FAILED) {
    allStates[coinName].isPlacingAskOrder = false;
  } else if (action.type === ActionType.CANCELASK_SETTLED) {
    allStates[coinName].isPlacingAskOrder = false;
    allStates[coinName].currentTradingAmount -= action.order.amt;
  } else if (action.type === ActionType.CANCELASK_SETTLED0) {
    allStates[coinName].orderInfo.order = undefined;
  } else if (action.type === ActionType.ORDERMATCHED_ADDQ) {
    allStates[coinName].orderMatchQueue.push({ sid: action.sid, amt: action.amt, rat: action.rat });
  } else if (action.type === ActionType.ORDERMATCHED_REMOVEQ) {
    // ignore return value as we should have referred ot it.
    allStates[coinName].orderMatchQueue.shift();
  } else if (action.type === ActionType.ORDERMATCHED_UNSETORDER) {
    allStates[coinName].orderInfo.order = undefined;
  }
}
