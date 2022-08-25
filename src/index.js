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
import { dispatch, logState } from './store';
import trackedCoin from './constant';
import startAuditor from './auditor';
import { createActionFromPayload, ActionType } from './action';

require('dotenv').config();
const console = require('./console')('INDEX');

console.log('crypto-bot running:');
(async function main() {
  try {
    startAuditor();
    const bkWallet = await getBitkubWallet();
    const bkSymbols = await getBitkubSymbols();
    const binanceWallet = await getBinanceWallet();
    const binanceExchangeInfo = await getBinanceExchangeInfo();

    Object.keys(trackedCoin).forEach((coinName) => {
      const { trade, bkSymbol, binanceSymbol } = trackedCoin[coinName];
      const { id: bkSymbolId } = { ...bkSymbols.result.find((item) => item.symbol === bkSymbol) };
      const bkBalance = Number(bkWallet[coinName]);
      const binanceWalletItem = binanceWallet.find((item) => item.coin === coinName);
      const binanceBalance = Number(binanceWalletItem ? binanceWalletItem.free : 0);
      const coinInfo = binanceExchangeInfo.symbols.find((item) => item.symbol === binanceSymbol);
      dispatch(
        coinName,
        createActionFromPayload(ActionType.INIT_STATE, {
          coinInfo,
          bitkubBalance: bkBalance,
          binanceBalance,
        }),
      );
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
