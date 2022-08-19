#!/bin/bash
yarn install
yarn build
pm2 delete crypto-bot
pm2 start --name crypto-bot ./dist/index.js
pm2 log