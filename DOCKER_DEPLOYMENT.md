# Docker Deployment Guide

## 🚀 Quick Start

### 1. Prepare Environment Variables

Before building the Docker image, you **MUST** create a `.env` file with your API credentials:

```bash
# Copy the example file
cp .env.example .env

# Edit .env and add your credentials
nano .env  # or use your preferred editor
```

**Required variables:**
```env
VITE_API_KEY=your_dashscope_api_key_here
VITE_ALIBABA_CLOUD_ACCESS_KEY_ID=your_access_key_id_here
VITE_ALIBABA_CLOUD_ACCESS_KEY_SECRET=your_access_key_secret_here
```

### 2. Build Docker Image

```bash
docker build -t wanstudio:latest .
```

### 3. Run Container

**Option A: Using environment file** (Recommended)
```bash
docker run -d \
  --name wanstudio \
  -p 80:80 \
  -p 3001:3001 \
  --env-file .env \
  wanstudio:latest
```

**Option B: Using individual environment variables**
```bash
docker run -d \
  --name wanstudio \
  -p 80:80 \
  -p 3001:3001 \
  -e VITE_API_KEY=your_key_here \
  -e VITE_ALIBABA_CLOUD_ACCESS_KEY_ID=your_id_here \
  -e VITE_ALIBABA_CLOUD_ACCESS_KEY_SECRET=your_secret_here \
  wanstudio:latest
```

### 4. Verify Deployment

**Check container logs:**
```bash
docker logs -f wanstudio
```

You should see:
```
========================================
Starting WanStudio services...
========================================

🚀 Starting Node.js backend on port 3001...
   Backend PID: 8
⏳ Waiting for backend to be ready...
✅ Backend is ready! (attempt 1/30)

✅ Starting Nginx on port 80...
========================================
WanStudio is ready!
Frontend: http://localhost:80
Backend:  http://localhost:3001
========================================
```

**Test backend health:**
```bash
curl http://localhost:3001/health
# Should return: {"status":"ok","service":"WanStudio Backend Proxy"}
```

**Access the application:**
- Frontend: http://localhost:80
- Backend API: http://localhost:3001

---

## 🔧 Troubleshooting

### Issue: 502 Bad Gateway

**Symptoms:**
- Browser shows Nginx 502 error
- Story2Scripts Agent fails with "502 Bad Gateway"

**Causes:**
1. Backend service failed to start
2. Environment variables not loaded
3. Backend startup timeout

**Solution:**

1. **Check container logs:**
   ```bash
   docker logs wanstudio
   ```

2. **Verify environment variables:**
   ```bash
   docker exec wanstudio env | grep VITE_API_KEY
   ```

3. **Check backend health:**
   ```bash
   docker exec wanstudio wget -O- http://localhost:3001/health
   ```

4. **Restart with environment file:**
   ```bash
   docker stop wanstudio
   docker rm wanstudio
   docker run -d --name wanstudio -p 80:80 -p 3001:3001 --env-file .env wanstudio:latest
   ```

### Issue: Backend not starting

**Check backend logs inside container:**
```bash
docker exec wanstudio cat /tmp/backend.log
```

**Common issues:**
- Missing `VITE_API_KEY` - Backend will start but API calls will fail
- Port 3001 already in use - Use different port: `-p 8001:3001`
- Permission issues - Run with appropriate user permissions

### Issue: API calls fail with authentication errors

**Verify API key is loaded:**
```bash
docker exec wanstudio node -e "require('dotenv').config(); console.log('API Key:', process.env.VITE_API_KEY?.substring(0, 10) + '...');"
```

**Solution:**
- Ensure `.env` file is passed correctly with `--env-file`
- Verify API key is valid in Alibaba Cloud console
- Check API key region matches your service region

---

## 📦 Docker Compose (Alternative)

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  wanstudio:
    build: .
    image: wanstudio:latest
    container_name: wanstudio
    ports:
      - "80:80"
      - "3001:3001"
    env_file:
      - .env
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "-q", "--spider", "http://localhost:3001/health"]
      interval: 10s
      timeout: 5s
      retries: 3
      start_period: 30s
```

**Run with Docker Compose:**
```bash
docker-compose up -d
docker-compose logs -f
```

---

## 🔒 Security Best Practices

1. **Never commit `.env` file** - Already in `.gitignore`
2. **Use Docker secrets** in production:
   ```bash
   echo "your_api_key" | docker secret create dashscope_api_key -
   ```
3. **Limit container permissions** - Run as non-root user
4. **Use reverse proxy** - Add SSL/TLS with nginx or Traefik
5. **Rotate API keys regularly**

---

## 🐳 Production Deployment

### Using Docker Registry

```bash
# Tag image
docker tag wanstudio:latest your-registry.com/wanstudio:latest

# Push to registry
docker push your-registry.com/wanstudio:latest

# Pull and run on production server
docker pull your-registry.com/wanstudio:latest
docker run -d \
  --name wanstudio \
  -p 80:80 \
  --env-file .env \
  --restart unless-stopped \
  your-registry.com/wanstudio:latest
```

### Resource Limits

```bash
docker run -d \
  --name wanstudio \
  -p 80:80 \
  --env-file .env \
  --memory="2g" \
  --cpus="2" \
  wanstudio:latest
```

---

## 📊 Monitoring

**View real-time logs:**
```bash
docker logs -f --tail 100 wanstudio
```

**Monitor resource usage:**
```bash
docker stats wanstudio
```

**Inspect container:**
```bash
docker inspect wanstudio
```

---

## 🔄 Updates

**Update to new version:**
```bash
# Pull latest code
git pull origin main

# Rebuild image
docker build -t wanstudio:latest .

# Stop and remove old container
docker stop wanstudio
docker rm wanstudio

# Run new container
docker run -d --name wanstudio -p 80:80 --env-file .env wanstudio:latest
```

---

## ❓ FAQ

**Q: Why do I need to pass environment variables?**  
A: The backend requires API credentials to communicate with Alibaba Cloud services. Without them, the Story2Scripts Agent and other features won't work.

**Q: Can I use the default .env.example file?**  
A: No, you must create your own `.env` file with real API credentials. The `.env.example` file contains placeholder values that won't work.

**Q: How do I get Alibaba Cloud API keys?**  
A: 
- DashScope API Key: https://help.aliyun.com/zh/model-studio/get-api-key
- Access Key ID/Secret: https://ram.console.aliyun.com/manage/ak

**Q: What if I don't have OSS configured?**  
A: OSS is optional. The system will fall back to using base64 data URLs for images.

**Q: Can I run on a different port?**  
A: Yes, use `-p 8080:80` to expose on port 8080 instead of 80.
