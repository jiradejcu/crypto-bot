

/* 
 * Either add `default` or specific syntax for importaing
 * - export default class
 * - import {} from '';
 *
 * https://stackoverflow.com/q/42652423/
 * */
export class State{
  constructor(coinInfo, bkBalance, binanceBalance){
    this.matchCount = 0;
    this.currentTradingAmount = 0;
    this.isPlacingAskOrder = false;
    this.isPlacingBidOrder = false;
    this.orderMatchQueue = [];
    this.orderInfo = {
      coinInfo: coinInfo,               // binanceExchangeInfo.symbols
      bkBalance: bkBalance,             // coin in BitKub
      binanceBalance: binanceBalance,   // coin in Binance
      order: undefined,
      bkBidOrders: [],
      bkAskOrders: [],
      binanceBidOrders: [],
      binanceAskOrders: [],
    };
  }
}
