import startHealthCheck from './healthCheck';
import startPriceDiff from './priceDiff';
import { notify } from './connections/lineNotify';
import { getSymbols as getBitkubSymbols } from './connections/bitkub';
import { getExchangeInfo as getBinanceExchangeInfo } from './connections/binance';
import { intersect } from './helpers/array';

require('dotenv').config();

console.log('crypto-bot-notify running:');

async function getIntersectSymbolNames() {
  const bkSymbols = await getBitkubSymbols();
  const bkSymbolNames = bkSymbols.result
    .filter(({ symbol }) => symbol !== 'THB_CTXC')
    .map(({ symbol }) => symbol.slice(4));
  const binanceExchangeInfo = await getBinanceExchangeInfo();
  const binanceSymbolNames = binanceExchangeInfo.symbols
    .map(({ symbol }) => symbol)
    .filter((symbol) => /USDT$/.test(symbol))
    .map((symbol) => symbol.slice(0, symbol.length - 4));
  const intersectSymbolNames = intersect(bkSymbolNames, binanceSymbolNames);
  return intersectSymbolNames;
}

(async function main() {
  const symbolNames = await getIntersectSymbolNames();
  const trackedCoin = {};
  symbolNames.forEach((symbolName) => {
    trackedCoin[symbolName] = {
      bkSymbol: `THB_${symbolName}`,
      binanceSymbol: `${symbolName}USDT`,
    };
  });
  try {
    startHealthCheck(trackedCoin);
    startPriceDiff(trackedCoin);
    await notify({ message : 'ยามเริ่มงานแล้วจ้าา' });
  } catch (error) {
    console.log(error);
  }
})();

process.on('SIGINT', async () => {
  console.log('receive SIGINT');
  await notify({ message : 'ยามไปพักก่อนน้าา' });
  process.exit();
});
