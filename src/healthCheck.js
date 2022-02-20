import { getFundsPage as getBitkubHealth } from './connections/bitkub';
import { notify } from './connections/lineNotify';

const prefix = 'HEALTH CHECK';
const console = require('./console')(prefix);

const health = {};

async function healthCheck(trackedCoin) {
  const healthCheckTimeout = Number(process.env.AUDIT_HEALTHCHECK_TIMEOUT);
  const bitkubHealth = await getBitkubHealth();

  health.BITKUB = bitkubHealth;
  const messages = [];

  const trackedCoinList = Object.keys(trackedCoin);

  health.BITKUB.forEach((coinHealth) => {
    const coinName = coinHealth.alias;
    console.log(`${coinName} withdrawal status: ${coinHealth.can_withdraw}`);
    if (trackedCoinList.includes(coinName)) {
      if (
        health[coinName] &&
        health[coinName].can_withdraw !== coinHealth.can_withdraw &&
        !health[coinName].timeout
      ) {
        const withdrawalMessage = (status) => (status === 1 ? 'enabled' : 'disabled');
        messages.push(
          `${coinName} withdrawal: ${withdrawalMessage(
            health[coinName].can_withdraw,
          )} => ${withdrawalMessage(coinHealth.can_withdraw)}`,
        );
      }
      if (!health[coinName]) health[coinName] = coinHealth;
      else health[coinName].can_withdraw = coinHealth.can_withdraw;

      if (health[coinName].timeout) clearTimeout(health[coinName].timeout);
      health[coinName].timeout = setTimeout(() => {
        delete health[coinName].timeout;
      }, healthCheckTimeout);
    }
  });
  if (messages.length > 0) {
    const message = `[${prefix}]\n${messages.join('\n')}`;
    await notify({ message });
  }
}

export default async function startHealthCheck(trackedCoin) {
  const { AUDIT_INTERVAL } = process.env;

  setInterval(() => {
    healthCheck(trackedCoin);
  }, AUDIT_INTERVAL);
}
