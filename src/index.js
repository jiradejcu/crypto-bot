import {
  getWallet as getBitkubWallet,
  subscribeOrderBook as subscribeBitkubOrderBook,
  subscribeTradeStream as subscribeBitkubTradeStream,
} from './connections/bitkub';
import { subscribeOrderBook as subscribeBinanceOrderBook } from './connections/binance';
import {
  getBinanceOrderbookChangeHandler,
  getBitkubOrderbookChangeHandler,
  getOrderMatchListener,
  initOrderInfo,
  logOrderInfo,
} from './trade';
import trackedCoin from './constant.json';

console.log('crypto-bot running:');
(async function main() {
  try {
    const wallet = await getBitkubWallet();
    const allTrackedCoinNames = Object.keys(trackedCoin);
    Object.entries(wallet).forEach(([coinName, balance]) => {
      if (allTrackedCoinNames.includes(coinName)) {
        initOrderInfo(coinName, balance);
      }
    });
    // logOrderInfo();

    Object.values(trackedCoin).forEach(({ coinName, bkSymbolId, bkSymbol, binanceSymbolId }) => {
      subscribeBitkubOrderBook(bkSymbolId, getBitkubOrderbookChangeHandler(coinName));
      subscribeBitkubTradeStream(bkSymbol, getOrderMatchListener(coinName));
      subscribeBinanceOrderBook(binanceSymbolId, getBinanceOrderbookChangeHandler(coinName));
    });
  } catch (error) {
    console.log(error);
  }
})();
