import Binance from 'binance-api-node';

require('dotenv').config();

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

/**
Sample Response:
{
  symbol: 'BTCUSDT',
  orderId: 6925935417,
  orderListId: -1,
  clientOrderId: 'EQ4GT0bviRtZik9EGf9gPJ',
  transactTime: 1627216526572,
  price: '28000.00000000',
  origQty: '0.00040000',
  executedQty: '0.00000000',
  cummulativeQuoteQty: '0.00000000',
  status: 'NEW',
  timeInForce: 'GTC',
  type: 'LIMIT',
  side: 'BUY',
  fills: []
}
*/
export async function placeBid(symbol, quantity, price, type = 'LIMIT') {
  let result;
  const options = {
    symbol,
    side: 'BUY',
    quantity,
    type,
  };
  if (type === 'LIMIT') options.price = price;
  if (process.env.BINANCE_ENABLE_TESTMODE === 'true') {
    result = await client.orderTest(options);
  } else {
    result = await client.order(options);
  }
  return result;
}
