import {
  getWallet as getBitkubWallet,
  subscribeOrderBook as subscribeBitkubOrderBook,
  subscribeTradeStream as subscribeBitkubTradeStream,
} from './connections/bitkub';
import {
  getExchangeInfo as getBinanceExchangeInfo,
  getWallet as getBinanceWallet,
  subscribeOrderBook as subscribeBinanceOrderBook,
} from './connections/binance';
import {
  // logOrderInfo,
  // placeBitkubOrder,
  // placeBinanceOrder,
  getBinanceOrderbookChangeHandler,
  getBitkubOrderbookChangeHandler,
  getOrderMatchListener,
  initOrderInfo,
} from './trade';
import trackedCoin from './constant.json';

console.log('crypto-bot running:');
(async function main() {
  try {
    const bkWallet = await getBitkubWallet();
    const binanceWallet = await getBinanceWallet();
    const binanceExchangeInfo = await getBinanceExchangeInfo();

    Object.keys(trackedCoin).forEach((coinName) => {
      const { bkSymbolId, bkSymbol, binanceSymbol } = trackedCoin[coinName];
      const bkBalance = bkWallet[coinName];
      const binanceWalletItem = binanceWallet.find((item) => item.coin === coinName);
      const binanceBalance = binanceWalletItem ? binanceWalletItem.free : 0;
      const coinInfo = binanceExchangeInfo.symbols.find((item) => item.symbol === binanceSymbol);
      initOrderInfo(coinName, coinInfo, bkBalance, binanceBalance);
      // logOrderInfo();
      subscribeBitkubOrderBook(bkSymbolId, getBitkubOrderbookChangeHandler(coinName));
      subscribeBitkubTradeStream(bkSymbol, getOrderMatchListener(coinName));
      subscribeBinanceOrderBook(binanceSymbol, getBinanceOrderbookChangeHandler(coinName));
    });
  } catch (error) {
    console.log(error);
  }
})();
