import {
  // placeBid,
  // placeAsk,
  // cancelOrder,
  getWallet as getBitkubWallet,
} from './connections/bitkub';
import {
  // placeBid,
  // placeAsk,
  // cancelOrder,
  getWallet as getBinanceWallet,
} from './connections/binance';
// import trackedCoin from './constant';

require('dotenv').config();

(async function main() {
  try {
    const bitkubWallet = await getBitkubWallet();
    const binanceWallet = await getBinanceWallet();
    console.log(bitkubWallet);
    console.log(binanceWallet);

    // const { binanceSymbol: symbol } = trackedCoin.ALPHA;
    // const { bitkubSymbol: symbol } = trackedCoin.ALPHA;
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
  process.exit();
});
