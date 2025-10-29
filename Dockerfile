# Use official Node.js 20 image
FROM node:20-slim

# Install FFmpeg with libass support and required dependencies
RUN apt-get update && \
    apt-get install -y \
    ffmpeg \
    libass-dev \
    openssl \
    git \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Verify FFmpeg installation and libass support
RUN ffmpeg -version && \
    ffmpeg -filters 2>&1 | grep subtitles && \
    echo "✅ FFmpeg with libass support installed successfully!"

# Set working directory
WORKDIR /app

# Copy package files first for better caching
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production=false

# Copy application code
COPY . .

# Generate Prisma client
RUN npx prisma generate

# Build the application
RUN npm run build

# Expose port
EXPOSE 3000

# Set environment to production
ENV NODE_ENV=production

# Start the application
CMD ["npm", "start"]
