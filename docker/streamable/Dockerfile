# Use Node.js LTS as the base image (Node.js 18+ required)
FROM node:lts

# Set workdir
WORKDIR /app

# Install the local chart-lite source instead of an upstream npm package.
COPY . /app
RUN npm install --ignore-scripts && npm run build

# Start the server (using streamable for transmission)
CMD ["node", "build/index.js", "--transport", "streamable", "--port", "1122"]
