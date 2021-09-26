import startHealthCheck from './healthCheck';
import startPriceDiff from './priceDiff';

require('dotenv').config();

console.log('crypto-bot-notify running:');
(async function main() {
  try {
    startHealthCheck();
    startPriceDiff();
  } catch (error) {
    console.log(error);
  }
})();

process.on('SIGINT', async () => {
  console.log('receive SIGINT');
  process.exit();
});
