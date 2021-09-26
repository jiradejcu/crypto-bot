import { getFundsPage as getBitkubHealth } from './connections/bitkub';
import { notify } from './connections/lineNotify';
import trackedCoin from './constant';

const prefix = 'HEALTH CHECK';
const console = require('./console')(prefix);

const health = {};

async function healthCheck() {
  const bitkubHealth = await getBitkubHealth();

  health.BITKUB = bitkubHealth;
  let message = '';

  const trackedCoinList = Object.keys(trackedCoin);

  health.BITKUB.forEach((coinHealth) => {
    const coinName = coinHealth.alias;
    console.log(`[${prefix} (${coinName})] withdrawal status: ${coinHealth.can_withdraw}`);
    if (trackedCoinList.includes(coinName)) {
      if (health[coinName] && health[coinName].can_withdraw !== coinHealth.can_withdraw) {
        message += `[${prefix} (${coinName})] withdrawal status: ${health[coinName].can_withdraw} =>  ${coinHealth.can_withdraw} `;
      }
      health[coinName] = coinHealth;
    }
  });
  if (message !== '') {
    await notify({ message });
  }
}

export default async function startHealthCheck() {
  const { AUDIT_INTERVAL } = process.env;

  setInterval(() => {
    healthCheck();
  }, AUDIT_INTERVAL);
}
