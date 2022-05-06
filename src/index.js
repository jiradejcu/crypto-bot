import {
  getSymbols as getBitkubSymbols,
  getWallet as getBitkubWallet,
  subscribeOrderBook as subscribeBitkubOrderBook,
  subscribeTradeStream as subscribeBitkubTradeStream,
} from './connections/bitkub';
import {
  getExchangeInfo as getBinanceExchangeInfo,
  getWallet as getBinanceWallet,
  subscribeOrderBook as subscribeBinanceOrderBook,
  subscribeTradeStream as subscribeBinanceTradeStream,
} from './connections/binance';
import {
  getBinanceOrderbookChangeHandler,
  getBitkubOrderbookChangeHandler,
  getOrderMatchListener,
  cancelCurrentAskOrder,
} from './trade';
import {
  dispatch,
  logState,
} from './store';
import trackedCoin from './constant';
import startAuditor from './auditor';
import { ActionFactory, ActionType } from './tests/action';

require('dotenv').config();

console.log('crypto-bot running:');
(async function main() {
  try {
    const actionFactory = new ActionFactory();
    startAuditor();
    const bkWallet = await getBitkubWallet();
    const bkSymbols = await getBitkubSymbols();
    const binanceWallet = await getBinanceWallet();
    const binanceExchangeInfo = await getBinanceExchangeInfo();

    Object.keys(trackedCoin).forEach((coinName) => {
      const { trade, bkSymbol, binanceSymbol } = trackedCoin[coinName];
      const { id: bkSymbolId } = {...bkSymbols.result.find((item) => item.symbol === bkSymbol)};
      const bkBalance = Number(bkWallet[coinName]);
      const binanceWalletItem = binanceWallet.find((item) => item.coin === coinName);
      const binanceBalance = Number(binanceWalletItem ? binanceWalletItem.free : 0);
      const coinInfo = binanceExchangeInfo.symbols.find((item) => item.symbol === binanceSymbol);
      dispatch(coinName, actionFactory.create4mPayload(
        ActionType.INITSTATE,
        {
          coinInfo : coinInfo,
          bitkubBalance : bkBalance,
          binanceBlanace : binanceBalance,
        }
      ));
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
    logState();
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
