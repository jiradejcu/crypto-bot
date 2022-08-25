/* eslint-disable no-unused-vars */
/* eslint-disable max-classes-per-file */
// ref:
// - javascript constructor
//      https://medium.com/young-coder/supporting-multiple-constructors-in-javascript-48cab12264ed
// - factory pattern
//      https://blog.sessionstack.com/how-javascript-works-the-factory-design-pattern-4-use-cases-7b9f0d22151d
// - copy object
//      https://www.digitalocean.com/community/tutorials/copying-objects-in-javascript
// - enum
// 	https://www.sohamkamani.com/javascript/enums/

export class ActionType {
  // Create new instances of the same class as static attributes
  static INIT_STATE = new ActionType('initialize_state');

  static BKBOOKCHANGE = new ActionType('bitkub_orderbook_change');

  static BIBOOKCHANGE = new ActionType('binance_orderbook_change');

  static PLACEASK_START = new ActionType('place_ask_order_start');

  static PLACEASK_FAILED = new ActionType('place_ask_order_failed');

  static PLACEASK_SETTLED = new ActionType('place_ask_order_settled');

  static PLACEBID_START = new ActionType('place_bid_order_start');

  static PLACEBID_FAILED = new ActionType('place_bid_order_failed');

  static PLACEBID_SETTLED = new ActionType('place_bid_order_settled');

  static CANCELASK_START = new ActionType('cancel_ask_order_start');

  static CANCELASK_FAILED = new ActionType('cancel_ask_order_failed');

  static CANCELASK_SETTLED = new ActionType('cancel_ask_order_settled');

  static CANCELASK_SETTLED0 = new ActionType('cancel_ask_order_settled0');

  static ORDERMATCHED_ADDQ = new ActionType('order_matched_add_queue');

  static ORDERMATCHED_REMOVEQ = new ActionType('order_matched_remove_queue');

  static ORDERMATCHED_UNSETORDER = new ActionType('order_matched_unset_order');

  constructor(name) {
    this.name = name;
  }
}

class GenericAction {
  constructor(type) {
    this.type = type;
  }
}

class InitializeStateAction extends GenericAction {
  constructor(coinInfo, bitkubBalance, binanceBalance) {
    super(ActionType.INIT_STATE);
    this.coinInfo = structuredClone(coinInfo);
    this.bitkubBalance = structuredClone(bitkubBalance);
    this.binanceBalance = structuredClone(binanceBalance);
  }

  static createActionFromPayload(payload) {
    return new InitializeStateAction(
      payload.coinInfo,
      payload.bitkubBalance,
      payload.binanceBalance,
    );
  }
}

/*
 * https://github.com/Ashlar/binance-api-node#partialdepth
 * */
class BinanceOrderBookChangeAction extends GenericAction {
  constructor(symbol, level, bids, asks) {
    super(ActionType.BIBOOKCHANGE);
    this.symbol = symbol;
    this.level = level;
    this.bids = structuredClone(bids);
    this.asks = structuredClone(asks);
  }

  static createActionFromPayload(payload) {
    return new BinanceOrderBookChangeAction(
      payload.symbol,
      payload.level,
      payload.bids,
      payload.asks,
    );
  }
}

/*
 * https://github.com/bitkub/bitkub-official-api-docs/blob/master/websocket-api.md#message-data
 * */
class BitkubOrderBookChangeAction extends GenericAction {
  constructor(event, data) {
    super(ActionType.BKBOOKCHANGE);
    this.event = event;
    this.data = structuredClone(data);
  }

  static createActionFromPayload(payload) {
    return new BitkubOrderBookChangeAction(payload.event, payload.data);
  }
}

class PlaceAskOrderStartAction extends GenericAction {
  constructor(amount) {
    super(ActionType.PLACEASK_START);
    this.amount = Number(amount);
  }

  static createActionFromPayload(payload) {
    return new PlaceAskOrderStartAction(payload.amount);
  }
}

class PlaceAskOrderFailedAction extends GenericAction {
  constructor(amount) {
    super(ActionType.PLACEASK_FAILED);
    this.amount = Number(amount);
  }

  static createActionFromPayload(payload) {
    return new PlaceAskOrderFailedAction(payload.amount);
  }
}

class PlaceAskOrderSettledAction extends GenericAction {
  constructor(order) {
    super(ActionType.PLACEASK_SETTLED);
    this.order = structuredClone(order);
  }

  static createActionFromPayload(payload) {
    return new PlaceAskOrderSettledAction(payload.order);
  }
}

class PlaceBidOrderStartAction extends GenericAction {
  constructor() {
    super(ActionType.PLACEBID_START);
  }

  static createActionFromPayload(payload) {
    return new PlaceBidOrderStartAction();
  }
}

class PlaceBidOrderFailedAction extends GenericAction {
  constructor() {
    super(ActionType.PLACEBID_FAILED);
  }

  static createActionFromPayload(payload) {
    return new PlaceBidOrderFailedAction();
  }
}

class PlaceBidOrderSettledAction extends GenericAction {
  constructor() {
    super(ActionType.PLACEBID_SETTLED);
  }

  static createActionFromPayload(payload) {
    return new PlaceBidOrderSettledAction();
  }
}

class CancelAskOrderStartAction extends GenericAction {
  constructor() {
    super(ActionType.CANCELASK_START);
  }

  static createActionFromPayload(payload) {
    return new CancelAskOrderStartAction();
  }
}

class CancelAskOrderFailedAction extends GenericAction {
  constructor() {
    super(ActionType.CANCELASK_FAILED);
  }

  static createActionFromPayload(payload) {
    return new CancelAskOrderFailedAction();
  }
}

class CancelAskOrderSettledAction extends GenericAction {
  constructor(order) {
    super(ActionType.CANCELASK_SETTLED);
    this.order = structuredClone(order);
  }

  static createActionFromPayload(payload) {
    return new CancelAskOrderSettledAction(payload.order);
  }
}

class CancelAskOrderSettledAction0 extends GenericAction {
  constructor() {
    super(ActionType.CANCELASK_SETTLED0);
  }

  static createActionFromPayload(payload) {
    return new CancelAskOrderSettledAction0();
  }
}

class OrderMatchedAddQueueAction extends GenericAction {
  constructor(sid, amt, rat) {
    super(ActionType.ORDERMATCHED_ADDQ);
    this.sid = structuredClone(sid);
    this.amt = structuredClone(amt);
    this.rat = structuredClone(rat);
  }

  static createActionFromPayload(payload) {
    return new OrderMatchedAddQueueAction(payload.sid, payload.amt, payload.rat);
  }
}

class OrderMatchedRemoveQueueAction extends GenericAction {
  constructor() {
    super(ActionType.ORDERMATCHED_REMOVEQ);
  }

  static createActionFromPayload(payload) {
    return new OrderMatchedRemoveQueueAction();
  }
}

class OrderMatchedUnsetOrderAction extends GenericAction {
  constructor() {
    super(ActionType.ORDERMATCHED_UNSETORDER);
  }

  static createActionFromPayload(payload) {
    return new OrderMatchedUnsetOrderAction();
  }
}

export function createActionFromPayload(type, payload) {
  console.assert(type instanceof ActionType);
  const actionType = type;
  let action;

  if (actionType === ActionType.INIT_STATE) {
    action = InitializeStateAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.BIBOOKCHANGE) {
    action = BinanceOrderBookChangeAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.BKBOOKCHANGE) {
    action = BitkubOrderBookChangeAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.PLACEBID_START) {
    action = PlaceBidOrderStartAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.PLACEBID_FAILED) {
    action = PlaceBidOrderFailedAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.PLACEBID_SETTLED) {
    action = PlaceBidOrderSettledAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.PLACEASK_START) {
    action = PlaceAskOrderStartAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.PLACEASK_FAILED) {
    action = PlaceAskOrderFailedAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.PLACEASK_SETTLED) {
    action = PlaceAskOrderSettledAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.CANCELASK_START) {
    action = CancelAskOrderStartAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.CANCELASK_FAILED) {
    action = CancelAskOrderFailedAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.CANCELASK_SETTLED) {
    action = CancelAskOrderSettledAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.CANCELASK_SETTLED0) {
    action = CancelAskOrderSettledAction0.createActionFromPayload(payload);
  } else if (actionType === ActionType.ORDERMATCHED_ADDQ) {
    action = OrderMatchedAddQueueAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.ORDERMATCHED_REMOVEQ) {
    action = OrderMatchedRemoveQueueAction.createActionFromPayload(payload);
  } else if (actionType === ActionType.ORDERMATCHED_UNSETORDER) {
    action = OrderMatchedUnsetOrderAction.createActionFromPayload(payload);
  }

  return action;
}
