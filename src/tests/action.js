// ref:
// - javascript constructor
//      https://medium.com/young-coder/supporting-multiple-constructors-in-javascript-48cab12264ed
// - factory pattern
//      https://blog.sessionstack.com/how-javascript-works-the-factory-design-pattern-4-use-cases-7b9f0d22151d
// - copy object
//      https://www.digitalocean.com/community/tutorials/copying-objects-in-javascript


/*
 * https://github.com/Ashlar/binance-api-node#partialdepth
 * */
export class BinanceAction {
  constructor(symbol, level, bids, asks) {
    this.symbol = symbol;
    this.level = level;
    // this.bids = Object.assign({}, options.bids);
    this.bids = JSON.parse(JSON.stringify(bids));
    this.asks = JSON.parse(JSON.stringify(asks));
  }
  
  static create4mReq(options) {
    return new BinanceAction(
      options.symbol,
      options.level,
      options.bids,
      options.asks
    );
  }
}

/*
 * https://github.com/bitkub/bitkub-official-api-docs/blob/master/websocket-api.md#message-data
 * */
export class BitkubAction {
  constructor(event, data) {
    this.event = event;
    // this.data = Object.assign({}, data);
    this.data = JSON.parse(JSON.stringify(data));
  }
  
  static create4mReq(options) {
    return new BitkubAction(options.event, options.data);
  }
}

export class ActionFactory{
 constructor(type){
   this.type_ = type
 }
 
 create4mReq(options){
   let actionType = this.type_;
   let action;
   
   if (actionType === "binance") {
     action = BinanceAction.create4mReq(options);
   } else if (actionType === "bitkub") {
     action = BitkubAction.create4mReq(options);
   }
   return action;
 }
}

// PlaceBid/PlaceAsk order also need to be an action
