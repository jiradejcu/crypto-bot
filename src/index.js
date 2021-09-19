import {
  // placeBid,
  // placeAsk,
  // cancelOrder,
  getSymbols as getBitkubSymbols,
  getWallet as getBitkubWallet,
  subscribeOrderBook as subscribeBitkubOrderBook,
  subscribeTradeStream as subscribeBitkubTradeStream,
} from './connections/bitkub';
import {
  // placeBid,
  // placeAsk,
  // cancelOrder,
  getExchangeInfo as getBinanceExchangeInfo,
  getWallet as getBinanceWallet,
  subscribeOrderBook as subscribeBinanceOrderBook,
  subscribeTradeStream as subscribeBinanceTradeStream,
} from './connections/binance';
import {
  logOrderInfo,
  getBinanceOrderbookChangeHandler,
  getBitkubOrderbookChangeHandler,
  getOrderMatchListener,
  cancelCurrentAskOrder,
  initOrderInfo,
} from './trade';
import trackedCoin from './constant';
import startAuditor from './auditor';
import startHealthcheck from './healthcheck';

require('dotenv').config();

console.log('crypto-bot running:');
(async function main() {
  try {
    startAuditor();
    startHealthcheck();
    const bkWallet = await getBitkubWallet();
    const bkSymbols = await getBitkubSymbols();
    const binanceWallet = await getBinanceWallet();
    const binanceExchangeInfo = await getBinanceExchangeInfo();

    Object.keys(trackedCoin).forEach((coinName) => {
      const { trade, bkSymbol, binanceSymbol } = trackedCoin[coinName];
      const bkSymbolId = bkSymbols.result.find((item) => item.symbol === bkSymbol).id;
      const bkBalance = Number(bkWallet[coinName]);
      const binanceWalletItem = binanceWallet.find((item) => item.coin === coinName);
      const binanceBalance = Number(binanceWalletItem ? binanceWalletItem.free : 0);
      const coinInfo = binanceExchangeInfo.symbols.find((item) => item.symbol === binanceSymbol);
      initOrderInfo(coinName, coinInfo, bkBalance, binanceBalance);
      if (process.env.TRADE === 'true' && trade) {
        console.log(`start trade: ${coinName}`);
        subscribeBitkubOrderBook(bkSymbolId, getBitkubOrderbookChangeHandler(coinName));
        subscribeBinanceOrderBook(binanceSymbol, getBinanceOrderbookChangeHandler(coinName));
        if (process.env.IS_BITKUB_PREMIUM === 'true') {
          subscribeBitkubTradeStream(bkSymbol, getOrderMatchListener(coinName));
        } else {
          subscribeBinanceTradeStream(binanceSymbol, getOrderMatchListener(coinName));
        }
      }
    });
    logOrderInfo();

    // const { binanceSymbol: symbol } = trackedCoin.ALPHA;
    // const { bkSymbol: symbol } = trackedCoin.ALPHA;
    // console.log(await placeBid(symbol, 20, 21.0));
    // console.log(await placeAsk(symbol, 20, 24.0));
    // Binance cancel by symbol
    // console.log(await cancelOrder(symbol));
    // Bitkub cancel by hash
    // console.log(await cancelOrder(hash));
  } catch (error) {
    console.log(error);
  }
})();

process.on('SIGINT', async () => {
  console.log('receive SIGINT');
  Object.keys(trackedCoin).forEach(async (coinName) => {
    await cancelCurrentAskOrder(coinName);
  });
  process.exit();
});
