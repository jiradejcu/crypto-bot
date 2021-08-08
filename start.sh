#!/bin/bash
yarn install
pm2 delete crypto-bot
pm2 start --name crypto-bot --cron "0 */15 * * * *" yarn -- run dev