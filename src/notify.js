import startHealthCheck from './healthCheck';
import startPriceDiff from './priceDiff';
import { notify } from './connections/lineNotify';
import {
  getSymbols as getBitkubSymbols,
  irregularSymbol,
  reverseIrregularSymbol,
} from './connections/bitkub';
import { getExchangeInfo as getBinanceExchangeInfo } from './connections/binance';
import { intersect } from './helpers/array';

require('dotenv').config();

console.log('crypto-bot-notify running:');

async function getIntersectSymbolNames() {
  const bitkubSymbols = await getBitkubSymbols();
  const bitkubSymbolNames = bitkubSymbols.result
    .map(({ symbol }) => symbol.slice(4))
    .map((symbol) => (symbol in irregularSymbol ? irregularSymbol[symbol] : symbol));

  const binanceExchangeInfo = await getBinanceExchangeInfo();
  const binanceSymbolNames = binanceExchangeInfo.symbols
    .map(({ symbol }) => symbol)
    .filter((symbol) => /USDT$/.test(symbol) || /BUSD$/.test(symbol))
    .map((symbol) => symbol.slice(0, symbol.length - 4));
  const intersectSymbolNames = intersect(bitkubSymbolNames, binanceSymbolNames);
  return intersectSymbolNames;
}

(async function main() {
  const symbolNames = await getIntersectSymbolNames();
  const trackedCoin = {};
  const binanceExchangeInfo = await getBinanceExchangeInfo();
  const binanceSymbols = binanceExchangeInfo.symbols.map(({ symbol }) => symbol);
  symbolNames.forEach((symbolName) => {
    trackedCoin[symbolName] = {
      bitkubSymbol: `THB_${
        reverseIrregularSymbol[symbolName] ? reverseIrregularSymbol[symbolName] : symbolName
      }`,
      binanceSymbol: binanceSymbols.includes(`${symbolName}USDT`)
        ? `${symbolName}USDT`
        : `${symbolName}BUSD`,
    };
  });
  console.log(trackedCoin);
  try {
    startHealthCheck(trackedCoin);
    startPriceDiff(trackedCoin);
    await notify({ message: 'เริ่มงานแล้วจ้าา' });
  } catch (error) {
    console.log(error);
  }
})();

process.on('SIGINT', async () => {
  console.log('receive SIGINT');
  await notify({ message: 'ไปพักก่อนน้าา' });
  process.exit();
});
