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
} from '../connections/bitkub';

import {
  subscribeOrderBook as subscribeBinanceOrderBook,
} from '../connections/binance';

import {ActionFactory, ActionType} from './action';

// describe() describes what the test is testing
describe("Action", () => {
  let trackedCoin = {
    BTC: { trade: true, bkSymbol: 'THB_BTC', binanceSymbol: 'BTCUSDT' }
  }
 
  let actionFactory = new ActionFactory();

  let bkWallet = null;
  let bkSymbols = null;
 
  // Applies to all tests in this file
  beforeAll(async () => {
    bkWallet = await getBitkubWallet();
    bkSymbols = await getBitkubSymbols();
  });

  it("returns a ActionFactory", () => {
    // Comparing the type
    expect(actionFactory).toBeInstanceOf(ActionFactory);
  });

  it("returns BitkubAction", async () => {
    let coinName = "BTC"
    // const { trade, bkSymbol, binanceSymbol } = trackedCoin[coinName];
    const bkSymbol = trackedCoin[coinName]['bkSymbol'];
    const { id: bkSymbolId } = {...bkSymbols.result.find((item) => item.symbol === bkSymbol)};
 
    let isExit = false;
    let ws = subscribeBitkubOrderBook(bkSymbolId, async (change_str) => {
      if (!isExit){
        const change = JSON.parse(change_str);
        let bkAction = actionFactory.create4mPayload(ActionType.BKBOOKCHANGE, change);
 
        expect(bkAction.event).toBe(change.event);
        expect(JSON.stringify(bkAction.data)).toBe(JSON.stringify(change.data));
 
        isExit = true;
      }
    });
 
    /* 
     * hacky approach
     * ref: https://stackoverflow.com/a/52610561/2514809
     * */
    async function waitForExit(){
      while(!isExit){
        await new Promise(resolve => setTimeout(resolve, 5));
      }
    }
    await waitForExit();
    // await new Promise((r) => setTimeout(r, 1000));
 
    ws.close();
  });
 
  it("return BinanceAction", async () => {
    let coinName = "BTC"
    const binanceSymbol = trackedCoin[coinName]["binanceSymbol"];
 
    let isExit = false;
    subscribeBinanceOrderBook(binanceSymbol, async (change) => {
      if (!isExit){
        let binanceAction = actionFactory.create4mPayload(ActionType.BIBOOKCHANGE, change);
 
        expect(binanceAction.symbol).toBe(change.symbol);
        expect(binanceAction.level).toBe(change.level);
        expect(JSON.stringify(binanceAction.bids)).toBe(JSON.stringify(change.bids));
        expect(JSON.stringify(binanceAction.asks)).toBe(JSON.stringify(change.asks));
 
        isExit = true;
      }
    });
 
    async function waitForExit(){
      while(!isExit){
        await new Promise(resolve => setTimeout(resolve, 5));
      }
    }
    await waitForExit();
 
  });
});
