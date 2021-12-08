import { getFundsPage as getBitkubHealth } from './connections/bitkub';
import { notify } from './connections/lineNotify';

const prefix = 'HEALTH CHECK';
const console = require('./console')(prefix);

const health = {};

async function healthCheck(trackedCoin) {
  const bitkubHealth = await getBitkubHealth();

  health.BITKUB = bitkubHealth;
  let message = '';

  const trackedCoinList = Object.keys(trackedCoin);

  health.BITKUB.forEach((coinHealth) => {
    const coinName = coinHealth.alias;
    console.log(`[${prefix} (${coinName})] withdrawal status: ${coinHealth.can_withdraw}`);
    if (trackedCoinList.includes(coinName)) {
      if (health[coinName] && health[coinName].can_withdraw !== coinHealth.can_withdraw) {
        message += `[${prefix} (${coinName})] withdrawal status: ${
          health[coinName].can_withdraw
        } => ${coinHealth.can_withdraw === 1 ? 'enabled' : 'disabled'}\n`;
      }
      health[coinName] = coinHealth;
    }
  });
  if (message !== '') {
    await notify({ message });
  }
}

export default async function startHealthCheck(trackedCoin) {
  const { AUDIT_INTERVAL } = process.env;

  setInterval(() => {
    healthCheck(trackedCoin);
  }, AUDIT_INTERVAL);
}
