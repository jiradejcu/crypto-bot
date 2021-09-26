import startHealthcheck from './healthcheck';

require('dotenv').config();

console.log('crypto-bot-notify running:');
(async function main() {
  try {
    startHealthcheck();
  } catch (error) {
    console.log(error);
  }
})();

process.on('SIGINT', async () => {
  console.log('receive SIGINT');
  process.exit();
});
