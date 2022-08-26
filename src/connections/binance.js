import Binance from 'binance-api-node';

require('dotenv').config();

const USDTHB = Number(process.env.USDTHB);

const client = Binance({
  apiKey: process.env.BINANCE_APIKEY,
  apiSecret: process.env.BINANCE_APISECRET,
});

export async function getExchangeInfo() {
  const result = await client.exchangeInfo();
  return result;
}

export async function getWallet() {
  let result = await client.accountCoins();
  result = result.filter((coin) => coin.free > 0);
  return result;
}

export function subscribeOrderBook(symbol, callback) {
  client.ws.partialDepth({ symbol, level: 20 }, callback);
}

export function subscribeTrade(symbol, callback) {
  client.ws.aggTrades([symbol], callback);
}

async function placeOrder(side, symbol, quantity, price, type) {
  let result;
  const _type = type.toUpperCase();
  const options = {
    symbol,
    side,
    quantity,
    type: _type,
  };
  if (options.type === 'LIMIT') {
    const usdPrice = Number(price) / USDTHB;
    options.price = Number(usdPrice.toFixed(4));
    options.timeInForce = 'GTC';
  }
  console.log(options);
  try {
    if (process.env.BINANCE_ENABLE_TESTMODE === 'true') {
      result = await client.orderTest(options);
    } else {
      result = await client.order(options);
    }
  } catch (err) {
    console.error(err);
  }
  return result;
}

export async function placeBid(symbol, quantity, price, type = 'LIMIT') {
  return placeOrder('BUY', symbol, quantity, price, type);
}

export async function placeAsk(symbol, quantity, price, type = 'LIMIT') {
  const {
    orderId,
    type: typ,
    price: orderPrice,
    origQty,
    transactTime,
  } = await placeOrder('SELL', symbol, quantity, price, type);
  return {
    id: orderId,
    typ,
    amt: Number(origQty),
    rat: Number(orderPrice) * USDTHB,
    ts: transactTime,
  };
}

export async function cancelOrder(symbol) {
  const result = await client.cancelOpenOrders({
    symbol,
  });
  return result;
}

export function subscribeTradeStream(symbol, callback) {
  client.ws.trades([symbol], callback);
}

/**
 * Sample Reponse:
 * [
 *   { price: '0.05411500', quantity: '5.55000000' },
 *   { price: '0.05416700', quantity: '11.80100000' }
 * ],
 */
export async function getAskOrders(symbol, limit) {
  const result = await client.book({ symbol, limit: limit || 30 });
  return result.asks;
}

export async function getTickers() {
  const result = await client.allBookTickers();
  return result;
}

export function parseOrderMatch(data) {
  const sid = data.sellerOrderId;
  const amt = Number(data.quantity);
  const rat = Number(data.price) * USDTHB;
  return [{ sid, amt, rat }];
}
