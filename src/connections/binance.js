import Binance from 'binance-api-node';

require('dotenv').config();

const client = Binance({
  apiKey: process.env.BINANCE_APIKEY,
  apiSecret: process.env.BINANCE_APISECRET,
});

export async function getWallet() {
  let result = await client.accountCoins();
  result = result.filter((coin) => coin.free > 0);
  console.log(result);
  return result;
}

export function subscribeOrderBook(symbolId, callback) {
  client.ws.depth(symbolId, callback);
}

export function subscribeTrade(symbolId, callback) {
  client.ws.aggTrades([symbolId], callback);
}