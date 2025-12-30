# Multi-stage build for optimized production image

# Stage 1: Build the frontend application
FROM docker.m.daocloud.io/node:20-alpine AS builder

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build the frontend application
RUN npm run build

# Stage 2: Production image with Node.js and Nginx
FROM docker.m.daocloud.io/node:20-alpine

# Install nginx for serving static files
RUN apk add --no-cache nginx

# Set working directory for backend
WORKDIR /app

# Copy backend server files and dependencies
COPY package*.json ./
COPY server.cjs ./
COPY .env.example ./.env

# Install only production dependencies
RUN npm ci --omit=dev

# Copy built frontend assets from builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy custom nginx configuration
COPY nginx.conf /etc/nginx/http.d/default.conf

# Create temp directory for file uploads
RUN mkdir -p /app/tmp

# Create startup script to run both services
RUN echo '#!/bin/sh' > /start.sh && \
    echo 'set -e' >> /start.sh && \
    echo '' >> /start.sh && \
    echo 'echo "========================================"' >> /start.sh && \
    echo 'echo "Starting WanStudio services..."' >> /start.sh && \
    echo 'echo "========================================"' >> /start.sh && \
    echo '' >> /start.sh && \
    echo '# Start Node.js backend' >> /start.sh && \
    echo 'echo "🚀 Starting Node.js backend on port 3001..."' >> /start.sh && \
    echo 'node server.cjs > /tmp/backend.log 2>&1 &' >> /start.sh && \
    echo 'BACKEND_PID=$!' >> /start.sh && \
    echo 'echo "   Backend PID: $BACKEND_PID"' >> /start.sh && \
    echo '' >> /start.sh && \
    echo '# Wait for backend to be ready' >> /start.sh && \
    echo 'echo "⏳ Waiting for backend to be ready..."' >> /start.sh && \
    echo 'MAX_ATTEMPTS=30' >> /start.sh && \
    echo 'ATTEMPT=0' >> /start.sh && \
    echo 'while [ $ATTEMPT -lt $MAX_ATTEMPTS ]; do' >> /start.sh && \
    echo '  ATTEMPT=$((ATTEMPT + 1))' >> /start.sh && \
    echo '  if wget -q --spider http://localhost:3001/health 2>/dev/null; then' >> /start.sh && \
    echo '    echo "✅ Backend is ready! (attempt $ATTEMPT/$MAX_ATTEMPTS)"' >> /start.sh && \
    echo '    break' >> /start.sh && \
    echo '  fi' >> /start.sh && \
    echo '  if [ $ATTEMPT -eq $MAX_ATTEMPTS ]; then' >> /start.sh && \
    echo '    echo "❌ Backend failed to start after $MAX_ATTEMPTS attempts"' >> /start.sh && \
    echo '    echo "Backend logs:"' >> /start.sh && \
    echo '    cat /tmp/backend.log' >> /start.sh && \
    echo '    exit 1' >> /start.sh && \
    echo '  fi' >> /start.sh && \
    echo '  echo "   Attempt $ATTEMPT/$MAX_ATTEMPTS - waiting..."' >> /start.sh && \
    echo '  sleep 1' >> /start.sh && \
    echo 'done' >> /start.sh && \
    echo '' >> /start.sh && \
    echo '# Start Nginx' >> /start.sh && \
    echo 'echo ""' >> /start.sh && \
    echo 'echo "✅ Starting Nginx on port 80..."' >> /start.sh && \
    echo 'echo "========================================"' >> /start.sh && \
    echo 'echo "WanStudio is ready!"' >> /start.sh && \
    echo 'echo "Frontend: http://localhost:80"' >> /start.sh && \
    echo 'echo "Backend:  http://localhost:3001"' >> /start.sh && \
    echo 'echo "========================================"' >> /start.sh && \
    echo 'echo ""' >> /start.sh && \
    echo '' >> /start.sh && \
    echo '# Tail backend logs in background' >> /start.sh && \
    echo 'tail -f /tmp/backend.log &' >> /start.sh && \
    echo '' >> /start.sh && \
    echo '# Start nginx in foreground' >> /start.sh && \
    echo 'exec nginx -g "daemon off;"' >> /start.sh && \
    chmod +x /start.sh

# Expose ports (80 for Nginx, 3001 for backend)
EXPOSE 80 3001

# Start both services using the startup script
CMD ["/start.sh"]
