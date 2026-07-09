# Production Deployment, Security & Scalability Plan

This document details the strategies, configurations, and best practices to ensure the Student Library Management System SaaS application is secure, highly available, and scalable under load.

---

## 1. Production Deployment Plan

The recommended deployment architecture uses Docker containerization orchestrated via AWS ECS (or a simple Docker Compose setup on VM instances like DigitalOcean/AWS EC2) with Next.js hosted on Vercel for fast global edge rendering.

```
                  +-----------------------------------+
                  |         Vercel (Frontend)         |
                  +-----------------+-----------------+
                                    | HTTPS Request
                                    v
+---------------------------------------------------------------------+
| AWS EC2 / ECS / VPS (Backend Host)                                  |
|                                                                     |
|   +-----------------------+           +--------------------------+  |
|   |   Nginx Controller    |           |    Node.js API Container |  |
|   |  (Reverse Proxy / SSL)| --------> |        (Port 5000)       |  |
|   +-----------+-----------+           +------------+-------------+  |
|               |                                    |                |
|               v                                    v                |
|       +-------+-------+                   +--------+---------+      |
|       |  Let's Encrypt|                   |   Redis Server   |      |
|       |  SSL Certs    |                   |   (Cache/Queue)  |      |
|       +---------------+                   +--------+---------+      |
+----------------------------------------------------|----------------+
                                                     v
                                            +--------+---------+
                                            |  RDS PostgreSQL  |
                                            | (Managed Database)|
                                            +------------------+
```

### 1.1 Sample Nginx Configuration (`nginx.conf`)
Located on the reverse proxy node to forward requests to the Node.js API container while managing SSL certificates:

```nginx
server {
    listen 80;
    server_name api.librarysaas.com *.librarysaas.com;
    return 301 https://$host$request_uri; # Force HTTPS redirect
}

server {
    listen 443 ssl http2;
    server_name api.librarysaas.com *.librarysaas.com;

    ssl_certificate /etc/letsencrypt/live/librarysaas.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/librarysaas.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    # Rate Limiting Zones can be linked here
    
    location / {
        proxy_pass http://127.0.0.1:5000; # Upstream Node.js Port
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Tenant-ID $http_x_tenant_id;
    }
}
```

### 1.2 Docker-Compose Configuration (`docker-compose.prod.yml`)
```yaml
version: '3.8'

services:
  api:
    build:
      context: ./apps/api
      dockerfile: Dockerfile
    environment:
      - NODE_ENV=production
      - PORT=5000
      - DATABASE_URL=postgresql://user:password@rds-host:5432/librarydb
      - REDIS_URL=redis://redis-host:6379/0
      - JWT_SECRET=VeryStrongSecretSignatureKey
    ports:
      - "5000:5000"
    restart: always
    depends_on:
      - redis

  redis:
    image: redis:7-alpine
    command: redis-server --requirepass RedisStrongPassword
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    restart: always

volumes:
  redis_data:
```

---

## 2. Security Best Practices

### 2.1 JWT & Refresh Token Session Management
- **Access Tokens**: Short lifetime (15 minutes), signed with HS256/RS256, stored in application memory in the web client.
- **Refresh Tokens**: Long lifetime (7 days), stored in the database to allow revocation (on logout or breach detection). Passed to the frontend via an **HttpOnly, Secure, SameSite=Strict Cookie** to prevent Cross-Site Scripting (XSS) extraction.

### 2.2 Role-Based Access Control (RBAC) Middleware
The API backend enforces fine-grained authorization. A middleware checks the user's permissions before resolving the route:

```typescript
// Express RBAC Middleware example
export const checkPermission = (requiredPermission: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const userPermissions = req.user.permissions; // Extracted from JWT
    
    if (userPermissions.includes(requiredPermission) || userPermissions.includes('admin:all')) {
      return next();
    }
    
    return res.status(403).json({
      success: false,
      message: "Forbidden: You do not have permissions to perform this action."
    });
  };
};

// Route attachment:
// router.delete('/students/:id', authenticateJWT, checkPermission('student:delete'), deleteStudent);
```

### 2.3 Application Security Hardening
- **SQL Injection Prevention**: Use Knex/Prisma/pg query parameters instead of string interpolation for custom raw SQL.
- **Headers Security**: Implement `helmet` on the backend to set HSTS, CSP (Content Security Policy), and block clickjacking.
- **CORS Configuration**: Restrict CORS access exclusively to registered subdomains `*.librarysaas.com` instead of wildcard `*`.
- **IP Rate Limiting**: Limit API requests using `express-rate-limit` with Redis storing requests per IP (e.g., maximum 100 requests per 15 minutes for standard routes, and 5 requests per 15 minutes for authentication login).

---

## 3. Scalability Strategy

To handle high traffic operations without performance loss:

1. **Database Read Replicas**:
   - Split database connection pools. Direct all write operations (`INSERT`, `UPDATE`, `DELETE`) to the Primary PostgreSQL instance, and route heavy reports/analytics queries (`GET` routes) to the PostgreSQL Read Replica.

2. **Redis Query Caching**:
   - Cache static and semi-static objects like Plan tiers, custom Seat categories, and Floor layouts in Redis.
   - Cache invalidation triggers whenever an Admin updates a plan or layout.

3. **Background Job Queues**:
   - Utilize a worker queue (BullMQ/Redis) to handle high load notifications during standard renewal periods (e.g. at 9:00 AM daily when thousands of expiry SMS are queued). The main API process remains free to handle seat check-ins and payments.
