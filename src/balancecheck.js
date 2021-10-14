import { getBalance as getBitkubWallet } from './connections/bitkub';
import { getWallet as getBinanceWallet } from './connections/binance';
import { notify } from './connections/lineNotify';
import trackedCoin from './constant';

const console = require('./console')('BALANCECHECK');

async function balanceCheck() {
  const bitkubWallet = await getBitkubWallet();
  const binanceBalance = await getBinanceWallet();
  console.log(bitkubWallet);
  console.log(binanceBalance);
}

export default async function startBalanceCheck() {
  await balanceCheck();
  setInterval(() => {
    balanceCheck();
  }, 3600 * 1000 * 3);
}

startBalanceCheck();
