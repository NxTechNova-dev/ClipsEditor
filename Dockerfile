# Use official Node.js 20 image
FROM node:20-slim

# Install FFmpeg with libass support and required dependencies
RUN apt-get update && \
    apt-get install -y \
    ffmpeg \
    libass-dev \
    openssl \
    git \
    python3 \
    python3-pip \
    python3-venv \
    libgl1 \
    libglib2.0-0 \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Install Python Dependencies for Video Processing (YOLO/OpenCV)
# We use a virtual environment to avoid conflicts with system packages
ENV VIRTUAL_ENV=/opt/venv
RUN python3 -m venv $VIRTUAL_ENV
ENV PATH="$VIRTUAL_ENV/bin:$PATH"

RUN pip3 install --no-cache-dir --upgrade pip && \
    pip3 install --no-cache-dir \
    opencv-python-headless \
    numpy \
    ffmpeg-python && \
    pip3 install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu && \
    pip3 install --no-cache-dir ultralytics

# Pre-download YOLO weights to avoid runtime download issues & permission errors
# We set the config dir to a writable location
ENV YOLO_CONFIG_DIR=/app/public/temp
RUN mkdir -p /app/public/temp && \
    python3 -c "from ultralytics import YOLO; YOLO('yolov8n.pt')"

# Verify FFmpeg installation and libass support
RUN ffmpeg -version && \
    ffmpeg -filters 2>&1 | grep subtitles && \
    echo "✅ FFmpeg with libass support installed successfully!"

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Copy configuration files needed for install and build
COPY next.config.* ./
COPY tailwind.config.ts postcss.config.mjs tsconfig.json ./

# Copy prisma schema (needed for postinstall prisma generate)
COPY prisma ./prisma

# Copy public directory (needed for static files like editedClips)
COPY public ./public

# Create public/temp and public/editedClips directories
RUN mkdir -p public/temp public/editedClips

# Install dependencies without triggering Prisma generate (schema copied later)
RUN PRISMA_SKIP_GENERATE=1 npm ci --include=dev

# Copy rest of application code
COPY . .

# Generate Prisma client
RUN npx prisma generate --schema ./prisma/schema.prisma

# Build the application
RUN npm run build

# Expose port
EXPOSE 3000

# Set environment to production
ENV NODE_ENV=production

# Start the application
CMD ["npm", "start"]
