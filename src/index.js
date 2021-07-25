import { subscribeOrderBook as subscribeBitkubOrderBook } from './connections/bitkub';
import { subscribeOrderBook as subscribeBinanceOrderBook } from './connections/binance';
import {
  getBinanceOrderbookChangeHandler,
  getBitkubOrderbookChangeHandler,
  onBinanceOrderbookChange,
} from './trade';

console.log('crypto-bot running:');
(async function main() {
  const trackCoins = [{ coinName: 'ALPHA', bkSymbolId: 76, binanceSymbolId: 'alphausdt' }];
  try {
    trackCoins.forEach(({ coinName, bkSymbolId, binanceSymbolId }) => {
      subscribeBitkubOrderBook(bkSymbolId, getBitkubOrderbookChangeHandler(coinName));
      subscribeBinanceOrderBook(binanceSymbolId, getBinanceOrderbookChangeHandler(coinName));
    });
  } catch (error) {
    console.log(error);
  }
})();
