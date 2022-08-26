// $ yarn build; yarn test
// or
// $ yarn test src/...test.js   to test a certain file directly.
//
// ref:
// - jest (also with babel)
//  - https://jestjs.io/docs/getting-started
//

import {
  getSymbols as getBitkubSymbols,
  getWallet as getBitkubWallet,
  subscribeOrderBook as subscribeBitkubOrderBook,
} from './connections/bitkub';

import { subscribeOrderBook as subscribeBinanceOrderBook } from './connections/binance';

import { createActionFromPayload, ActionType } from './action';

// describe() describes what the test is testing
describe('Action', () => {
  const trackedCoin = {
    BTC: { trade: true, bitkubSymbol: 'THB_BTC', binanceSymbol: 'BTCUSDT' },
  };

  let bitkubWallet = null;
  let bitkubSymbols = null;

  // Applies to all tests in this file
  beforeAll(async () => {
    bitkubWallet = await getBitkubWallet();
    bitkubSymbols = await getBitkubSymbols();
  });

  it('returns BitkubAction', async () => {
    const coinName = 'BTC';
    // const { trade, bitkubSymbol, binanceSymbol } = trackedCoin[coinName];
    const { bitkubSymbol } = trackedCoin[coinName];
    const { id: bitkubSymbolId } = { ...bitkubSymbols.result.find((item) => item.symbol === bitkubSymbol) };

    let isExit = false;
    const ws = subscribeBitkubOrderBook(bitkubSymbolId, async (change_str) => {
      if (!isExit) {
        const change = JSON.parse(change_str);
        const bkAction = createActionFromPayload(ActionType.BKBOOKCHANGE, change);

        expect(bkAction.event).toBe(change.event);
        expect(JSON.stringify(bkAction.data)).toBe(JSON.stringify(change.data));

        isExit = true;
      }
    });

    /*
     * hacky approach
     * ref: https://stackoverflow.com/a/52610561/2514809
     * */
    async function waitForExit() {
      while (!isExit) {
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
    }
    await waitForExit();
    // await new Promise((r) => setTimeout(r, 1000));

    ws.close();
  });

  it('return BinanceAction', async () => {
    const coinName = 'BTC';
    const { binanceSymbol } = trackedCoin[coinName];

    let isExit = false;
    subscribeBinanceOrderBook(binanceSymbol, async (change) => {
      if (!isExit) {
        const binanceAction = createActionFromPayload(ActionType.BIBOOKCHANGE, change);

        expect(binanceAction.symbol).toBe(change.symbol);
        expect(binanceAction.level).toBe(change.level);
        expect(JSON.stringify(binanceAction.bids)).toBe(JSON.stringify(change.bids));
        expect(JSON.stringify(binanceAction.asks)).toBe(JSON.stringify(change.asks));

        isExit = true;
      }
    });

    async function waitForExit() {
      while (!isExit) {
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
    }
    await waitForExit();
  });
});
