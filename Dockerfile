FROM node:18.1.0-alpine3.14

RUN apk add bash

RUN npm install pm2@latest -g

RUN mkdir /app

WORKDIR /app

# Define default command.
CMD ["bash"]
