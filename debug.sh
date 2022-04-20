#!/bin/bash
yarn install
yarn build

#
# "dev:debug": "babel-node --inspect ./src/index.js",
# $ yarn dev:debug
# 
# Using Chrome DevTools
#  - chrome://inspect
#  - You can set breakpoints. The source is the one in the memory.
#
# Using VSCode
#  - some variable mapping is done properly
#  - can write code in vim and then debug in vscode
#
yarn dev:debug

#
# Using cli
# https://www.digitalocean.com/community/tutorials/how-to-debug-node-js-with-the-built-in-debugger-and-chrome-devtools
# "dev:cli": "babel-node inspect ./src/index.js",
# $ yarn dev:cli
#
# Then set breakpoints manually using (this can be done at runtime)
#   debugger;
#
# But the code will be shown in the compiled version
# 
# Note:
#  - <debug> c
#  - <debug> pause
#  - <debug> .exit
#

