
export class State{
  constructor(coinInfo, bkBalance, binanceBalance){
    this.matchCount = 0;
    this.currentTradingAmount = 0;
    this.isPlacingAskOrder = false;
    this.isPlacingBidOrder = false;
    this.orderMatchQueue = [];
    this.orderInfo = {
      coinInfo: coinInfo,
      bkBalance: bkBalance,
      binanceBalance: binanceBalance,
      order: undefined,
      bkBidOrders: [],
      bkAskOrders: [],
      binanceBidOrders: [],
      binanceAskOrders: [],
    };
  }
}
