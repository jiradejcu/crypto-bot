import { subscribeTradeStream } from './connections/binance';
import { notify } from './connections/lineNotify';
import trackedCoin from './constant';

const console = require('./console')('LIQUIDATECHECK');

const now = () => new Date().getTime() / 1000;
export default function startLiquidateCheck() {
  const coin = process.env.LIQUIDATECHECK_BORROW_COIN;
  const symbol = trackedCoin[coin].binanceSymbol;
  console.log('Start LIQUIDATECHECK bot:');
  let lastNotify = 0;
  subscribeTradeStream(symbol, ({ price }) => {
    const amount = Number(process.env.LIQUIDATECHECK_BORROW_AMOUNT);
    const value = amount * price;
    const collateral = Number(process.env.LIQUIDATECHECK_COLLATERAL_USDT_VALUE);
    const threshold = Number(process.env.LIQUIDATECHECK_WARNING_THRESHOLD);
    if (value / collateral > threshold && now() - lastNotify > 10) {
      lastNotify = now();
      notify({
        messsage: `[LINQUIDATECHECK] Warning ${amount}${coin}@${price} value exceed ${
          threshold * 100
        }% of ${collateral}USDT`,
      });
    }
  });
}

startLiquidateCheck();
