import Binance from 'binance-api-node';

const client = Binance();

export function subscribeOrderBook(symbolId, callback) {
  client.ws.depth(symbolId, callback);
}

export function subscribeTrade(symbolId, callback) {
  client.ws.aggTrades([symbolId], callback);
}