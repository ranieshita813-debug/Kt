---
title: Deployment
description: Deploy Kt to Node, Docker, or serverless.
---

# Deployment

## Production Checklist

- [ ] Set `APP_ENV=production`
- [ ] Set `APP_DEBUG=false`
- [ ] Generate `APP_KEY` with `kt key:generate`
- [ ] Set `SESSION_SECRET`
- [ ] Configure database connection
- [ ] Enable `Secure` cookies (`secure: true`)
- [ ] Set up reverse proxy (Nginx, Apache)
- [ ] Configure SSL/TLS
- [ ] Set up process manager (PM2, systemd)
- [ ] Configure log rotation

## Example: systemd Service

```ini
# /etc/systemd/system/kt-app.service
[Unit]
Description=Kt Framework Application
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/kt-app
Environment=APP_ENV=production
Environment=APP_DEBUG=false
ExecStart=/usr/bin/node dist/server.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

## Example: Nginx Reverse Proxy

```nginx
server {
    listen 80;
    server_name example.com;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `APP_ENV` | Application environment | `production` |
| `APP_DEBUG` | Debug mode | `false` |
| `APP_KEY` | Encryption key | (required) |
| `HOST` | Server host | `0.0.0.0` |
| `PORT` | Server port | `3000` |
| `DB_CONNECTION` | Database driver | `sqlite` |
| `DB_DATABASE` | Database path | `./database/app.sqlite` |
| `SESSION_SECRET` | Session encryption key | (required) |
