import CryptoJS from 'crypto-js';
import { get, getJson, postJson } from '../helpers/api';

require('dotenv').config();
const WebSocket = require('ws');
const cheerio = require('cheerio');

export const REST_ENDPOINT = 'https://api.bitkub.com';
export const WS_ENDPOINT = 'wss://api.bitkub.com/websocket-api';
export const secureHeader = { 'X-BTK-APIKEY': process.env.BITKUB_APIKEY };

export function signPayload(payload) {
  const ts = new Date().getTime();
  const sig = CryptoJS.HmacSHA256(
    JSON.stringify({ ...payload, ts }),
    process.env.BITKUB_APISECRET,
  ).toString(CryptoJS.enc.Hex);

  return { ...payload, ts, sig };
}

/**
Sample Response:
{
  "error": 0,
  "result": [
    {
      "id": 1,
      "symbol": "THB_BTC",
      "info": "Thai Baht to Bitcoin"
    },
    {
      "id": 2,
      "symbol": "THB_ETH",
      "info": "Thai Baht to Ethereum"
    }
  ]
}
 */
export async function getSymbols() {
  const url = `${REST_ENDPOINT}/api/market/symbols`;
  const response = await getJson(url);
  return response;
}

/**
Sample Response:
{
  "error": 0,
  "result": {
    "THB": 188379.27,
    "BTC": 8.90397323,
    "ETH": 10.1
  }
}
 */
export async function getWallet() {
  const response = await postJson(
    `${REST_ENDPOINT}/api/market/wallet`,
    signPayload({}),
    secureHeader,
  );
  if (response.error !== 0) {
    throw Error(`Bitkub getWallet error with code: ${response.error}`);
  }

  return response.result;
}

export async function getBalance() {
  const response = await postJson(
    `${REST_ENDPOINT}/api/market/balances`,
    signPayload({}),
    secureHeader,
  );
  if (response.error !== 0) {
    throw Error(`Bitkub getBalance error with code: ${response.error}`);
  }

  return response.result;
}

async function placeOrder(side, sym, amt, rat, typ) {
  const url =
    process.env.BITKUB_ENABLE_TESTMODE === 'true'
      ? `${REST_ENDPOINT}/api/market/place-${side}/test`
      : `${REST_ENDPOINT}/api/market/place-${side}`;
  const response = await postJson(url, signPayload({ sym, amt, rat, typ }), secureHeader);
  if (response.error !== 0) {
    throw Error(
      `Bitkub placeOrder(side=${side}, sym=${sym}, amt=${amt}, rat=${rat}, typ=${typ}) error with code: ${response.error}`,
    );
  }
  return response.result;
}

/**
Sample Response:
{
  "error": 0,
  "result": {
    "id": 0, // order id
    "hash": "test", // test hash
    "typ": "limit", // order type
    "amt": 1.00000000, // selling amount
    "rat": 15000, // rate
    "fee": 37.5, // fee
    "cre": 37.5, // fee credit used
    "rec": 15000, // amount to receive
    "ts": 1533834844 // timestamp
  }
}
 */
export async function placeAsk(sym, amt, rat, typ = 'limit') {
  return placeOrder('ask', sym, amt, rat, typ);
}

/**
Sample Response:
// {
//   "error": 0,
//   "result": {
//     "id": 1, // order id
//     "hash": "fwQ6dnQWQPs4cbatF5Am2xCDP1J", // order hash
//     "typ": "limit", // order type
//     "amt": 1000, // spending amount
//     "rat": 15000, // rate
//     "fee": 2.5, // fee
//     "cre": 2.5, // fee credit used
//     "rec": 0.06666666, // amount to receive
//     "ts": 1533834547 // timestamp
//   }
// }
*/
export async function placeBid(sym, fiatAmt, rat, typ = 'limit') {
  return placeOrder('bid', sym, fiatAmt, rat, typ);
}

/**
Sample Response:
{
  "error": 0
}
 */
export async function cancelOrder(orderHash) {
  const url = `${REST_ENDPOINT}/api/market/cancel-order`;
  const response = await postJson(url, signPayload({ hash: orderHash }), secureHeader);
  if (response.error !== 0) {
    throw Error(`Bitkub cancelOrder(orderHash=${orderHash}) error with code: ${response.error}`);
  }
  return response.result;
}

/**
Sample Response:
{
   "error": 0,
   "result": "BYGoc1Pt81s1ouhZD095UtMdwWU2ZU0tVPYZSZ22WPU8GcMC9jOldV3e9aBJoDWLsfqxWH8jkZYI9ID4EZeeueEFNDL1OznPcS0z1Da19sSF0MlBbqpgT3TQpyp2oea9"
}
 */
export async function getWstoken() {
  const url = `${REST_ENDPOINT}/api/market/wstoken`;
  const response = await postJson(url, signPayload({}), secureHeader);

  return response.result;
}

export function subscribeOrderBook(symbolId, callback) {
  const url = `${WS_ENDPOINT}/orderbook/${symbolId}`;
  const ws = new WebSocket(url);
  ws.on('open', async () => {
    const wstoken = await getWstoken();
    ws.send(wstoken);
  });
  ws.on('message', callback);
  return ws;
}

export function subscribeTradeStream(symbol, callback) {
  const url = `${WS_ENDPOINT}/market.trade.${symbol}`;
  const ws = new WebSocket(url);
  ws.on('message', callback);
}

export async function withdraw(coinName, amount, address) {
  const url = `${REST_ENDPOINT}/api/crypto/withdraw`;
  const response = await postJson(
    url,
    signPayload({ cur: coinName, amt: amount, adr: address }),
    secureHeader,
  );

  if (response.error !== 0) {
    throw Error(
      `Bitkub withdraw(cur=${coinName}, amt=${amount}, adr=${address}) error with code: ${response.error}`,
    );
  }
  return response.result;
}

/**
Sample Response:
[
  [
    680, // order id
    1529491094, // timestamp
    997.50, // volume
    10000.00, // rate
    0.09975000 // amount
  ],
  ...
]
 */
export async function getAskOrders(symbol, limit) {
  const url = `${REST_ENDPOINT}/api/market/asks`;
  const response = await getJson(`${url}?sym=${symbol}&lmt=${limit}`);

  if (response.error !== 0) {
    throw Error(
      `Bitkub getAskOrders(${url}?sym=${symbol}&lmt=${limit}) error with code: ${response.error}`,
    );
  }

  return response.result;
}

export async function getTickers() {
  const url = `${REST_ENDPOINT}/api/market/ticker`;
  const response = await getJson(url);

  return response;
}

export async function getFundsPage() {
  const url = `https://www.bitkub.com/funds`;
  const response = await get(url);
  const $ = cheerio.load(response);
  return JSON.parse($('#__NEXT_DATA__').html()).props.pageProps.symbols;
}

export const irregularSymbol = {
  LUNA: "LUNC",
  LUNA2: "LUNA",
};

export const reverseIrregularSymbol = Object.assign({}, ...Object.entries(irregularSymbol).map(([a,b]) => ({ [b]: a })));

export function parseOrderMatch(data) {
  const results = [];
  data.split(/\r?\n/).forEach((line) => {
    const parsed = JSON.parse(line);
    const {sid} = parsed;
    const {amt} = parsed;
    const {rat} = parsed;
    results.push({ sid, amt, rat });
  });
  return results;
}