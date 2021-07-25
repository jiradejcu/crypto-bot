import {
  getSymbols,
  getWallet,
  placeAsk,
  subscribeOrderBook as subscribeBitkubOrderBook,
} from './connections/bitkub';
import { subscribeOrderBook as subscribeBinanceOrderBook } from './connections/binance';
import {
  getBinanceOrderbookChangeHandler,
  getBitkubOrderbookChangeHandler,
  onBinanceOrderbookChange,
} from './trade';
import trackCoin from './constant.json';

console.log('crypto-bot running:');
(async function main() {
  try {
    Object.values(trackCoin).forEach(({ coinName, bkSymbolId, binanceSymbolId }) => {
      subscribeBitkubOrderBook(bkSymbolId, getBitkubOrderbookChangeHandler(coinName));
      subscribeBinanceOrderBook(binanceSymbolId, getBinanceOrderbookChangeHandler(coinName));
    });
  } catch (error) {
    console.log(error);
  }
})();
