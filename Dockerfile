FROM node:17.9.0-alpine3.15

RUN apk add bash

RUN npm install pm2@latest -g

RUN mkdir /app

WORKDIR /app

# Define default command.
CMD ["bash"]
