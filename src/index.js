import {
  getSymbols as getBitkubSymbols,
  getWallet as getBitkubWallet,
  subscribeOrderBook as subscribeBitkubOrderBook,
  subscribeTradeStream as subscribeBitkubTradeStream,
  parseOrderMatch as parseBitkubOrderMatch,
  reverseIrregularSymbol,
} from './connections/bitkub';
import {
  getExchangeInfo as getBinanceExchangeInfo,
  getWallet as getBinanceWallet,
  subscribeOrderBook as subscribeBinanceOrderBook,
  subscribeTradeStream as subscribeBinanceTradeStream,
  parseOrderMatch as parseBinanceOrderMatch,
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
    const bitkubWallet = await getBitkubWallet();
    console.log('Bitkub Wallet:', bitkubWallet);
    const bitkubSymbols = await getBitkubSymbols();
    const binanceWallet = await getBinanceWallet();
    console.log('Binance Wallet:', binanceWallet);
    const binanceExchangeInfo = await getBinanceExchangeInfo();

    Object.keys(trackedCoin).forEach((coinName) => {
      const { trade, bitkubSymbol, binanceSymbol } = trackedCoin[coinName];
      const { id: bitkubSymbolId } = {
        ...bitkubSymbols.result.find((item) => item.symbol === bitkubSymbol),
      };
      const bitkubBalance = Number(
        bitkubWallet[
          reverseIrregularSymbol[coinName] ? reverseIrregularSymbol[coinName] : coinName
        ],
      );
      const binanceWalletItem = binanceWallet.find((item) => item.coin === coinName);
      const binanceBalance = Number(binanceWalletItem ? binanceWalletItem.free : 0);
      const coinInfo = binanceExchangeInfo.symbols.find((item) => item.symbol === binanceSymbol);
      dispatch(
        coinName,
        createActionFromPayload(ActionType.INIT_STATE, {
          coinInfo,
          bitkubBalance,
          binanceBalance,
        }),
      );
      if (process.env.TRADE === 'true' && trade) {
        console.log(`start trade: ${coinName}`);
        subscribeBitkubOrderBook(bitkubSymbolId, getBitkubOrderbookChangeHandler(coinName));
        subscribeBinanceOrderBook(binanceSymbol, getBinanceOrderbookChangeHandler(coinName));
        if (process.env.IS_BITKUB_PREMIUM === 'true') {
          subscribeBitkubTradeStream(bitkubSymbol, (data) => {
            getOrderMatchListener(coinName)(parseBitkubOrderMatch(data));
          });
        } else {
          subscribeBinanceTradeStream(binanceSymbol, (data) => {
            getOrderMatchListener(coinName)(parseBinanceOrderMatch(data));
          });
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
