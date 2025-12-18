FROM python:3.11-slim

# Install System Dependencies (FFmpeg + Fonts)
RUN apt-get update && apt-get install -y \
    ffmpeg \
    fonts-noto \
    fonts-noto-cjk \
    && rm -rf /var/lib/apt/lists/*

# Set Workdir
WORKDIR /app

# Install Python Deps
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy Code
COPY . .

# Entrypoint (Cloud Run Job)
CMD ["python", "worker.py"]
