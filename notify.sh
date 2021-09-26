#!/bin/bash
yarn install
yarn build
pm2 delete crypto-bot-notify
pm2 start --name crypto-bot-notify ./dist/notify.js
pm2 log