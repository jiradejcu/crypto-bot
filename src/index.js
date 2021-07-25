import {
  getWallet as getBitkubWallet,
  subscribeOrderBook as subscribeBitkubOrderBook,
  subscribeTradeStream as subscribeBitkubTradeStream,
} from './connections/bitkub';
import {
  getWallet as getBinanceWallet,
  subscribeOrderBook as subscribeBinanceOrderBook,
} from './connections/binance';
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
    const bkWallet = await getBitkubWallet();
    const binanceWallet = await getBinanceWallet();
    // const result = await placeBinanceBid('BTCUSDT', 0.0004, 28000, 'MARKET');
    // logOrderInfo();

    Object.keys(trackedCoin).forEach((coinName) => {
      const { bkSymbolId, bkSymbol, binanceSymbol } = trackedCoin[coinName];
      const bkBalance = bkWallet[coinName];
      const binanceWalletItem = binanceWallet.find((item) => item.coin === coinName);
      const binanceBalance = binanceWalletItem ? binanceWalletItem.free : 0;
      initOrderInfo(coinName, bkBalance, binanceBalance);
      subscribeBitkubOrderBook(bkSymbolId, getBitkubOrderbookChangeHandler(coinName));
      subscribeBitkubTradeStream(bkSymbol, getOrderMatchListener(coinName));
      subscribeBinanceOrderBook(binanceSymbol, getBinanceOrderbookChangeHandler(coinName));
    });
  } catch (error) {
    console.log(error);
  }
})();
