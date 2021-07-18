import { subscribeOrderBook as subscribeBitkubOrderBook } from './connections/bitkub';
import { subscribeOrderBook as subscribeBinanceOrderBook } from './connections/binance';
import { onBitkubOrderbookChange, onBinanceOrderbookChange } from './trade';

console.log('crypto-bot running:');

(async function main() {
  try {
    // subscribeBitkubOrderBook(76, onBitkubOrderbookChange);
    // subscribeBinanceOrderBook('btcusdt', onBinanceOrderbookChange);
  } catch (error) {
    console.log(error);
  }
})();
