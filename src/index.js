import { subscribeOrderBook } from './connections/bitkub';
import { onBitkubOrderbookChange } from './trade';

console.log('crypto-bot running:');

(async function main() {
  try {
    subscribeOrderBook(76, onBitkubOrderbookChange);
  } catch (error) {
    console.log(error);
  }
})();
