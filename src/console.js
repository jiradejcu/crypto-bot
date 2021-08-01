module.exports = (prefix) => ({
    log: (...args) => {
      console.log(`${new Date().toISOString()} [${prefix}]`, ...args);
    },
    error: (...args) => {
      console.error(`${new Date().toISOString()} [${prefix}]`, ...args);
    },
  });
