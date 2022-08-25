// ref:
// https://betterstack.com/community/guides/logging/how-to-install-setup-and-use-pino-to-log-node-js-applications/
// https://github.com/pinojs/pino-pretty/blob/master/Readme.md

import pino from 'pino';

export default pino(
  {
    level: process.env.PINO_LOG_LEVEL || 'info',
  },
  // ${__dirname} = /app/dist/ 
  // let's use date in the filename for simply log rotation.
  pino.destination(`${__dirname}/trading.log`)  // 
);

