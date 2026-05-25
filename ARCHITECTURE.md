# Exposys Data Labs: Enterprise Outreach Hub
## Architectural Blueprint & Production Optimization Guide

---

## 1. Complete Scalable System Architecture

The Exposys Outreach Hub is designed with an **event-driven, decoupled microservices-ready architecture**. 
Below is the system architecture showing how user interactions, API endpoints, background jobs, and real-time streams flow across the cluster.

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│                             CLIENT CONSOLE LAYER (Vite SPA)                      │
│                                                                                  │
│   ┌────────────────────┐     ┌───────────────────────┐    ┌──────────────────┐   │
│   │   SPA Route Views  │ ──> │ Secured HTTP Clients  │ ──>│  Browser WS Sync │   │
│   │   Dashboard, Campaign │     │ JWT & CSRF Tokens     │    │  Reconnecting    │   │
│   └────────────────────┘     └───────────────────────┘    └──────────────────┘   │
└──────────────────────────────────────────┬──────────────────────────▲────────────┘
                                           │ HTTPS REST API           │
                                           │ CORS/CSRF Screened       │
                                           ▼                          │ live websockets
┌─────────────────────────────────────────────────────────────────────┼────────────┐
│                             API GATEWAY & ROUTER LAYER              │            │
│                                                                     │            │
│   ┌──────────────────────────────────────────────────────────────┐  │            │
│   │ Node.js / Express Core Server                                │  │            │
│   │                                                              │  │            │
│   │ ├─ API Rate Limit (Auth Profile vs Core API Profile)        │  │            │
│   │ ├─ Sanitizers (XSS Escaper, Prototype Pollution blocker)     │  │            │
│   │ └─ JWT authGuard & Active Refresh Token Rotating Maps        │  │            │
│   └──────────────────────────────┬───────────────────────────────┘  │            │
└──────────────────────────────────┼──────────────────────────────────┼────────────┘
                                   │ Database Queries                 │
                                   ▼                                  │
┌─────────────────────────────────────────────────────────────────────┼────────────┐
│                             DATA & STATE REGISTRY                   │            │
│                                                                     │            │
│   ┌───────────────────────────┐         ┌───────────────────────────┼────────┐   │
│   │ Firestore Database        │         │ Redis Pub/Sub Cache       │        │   │
│   │ Document Clusters         │         │ Dynamic WS Server Bridge  │        │   │
│   │ Campaigns & Candidates    │ <─────> │ ws:// Connection Pool     │        │   │
│   └───────────────────────────┘         └───────────────────────────┴────────┘   │
└──────────────────────────────────────────────────▲───────────────────────────────┘
                                                   │
                                                   │ Queue Jobs
                                                   ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│                         CELERY BACKGROUND WORKERS & SCHEDULERS                   │
│                                                                                  │
│   ┌───────────────────────┐     ┌───────────────────────┐    ┌───────────────┐   │
│   │ Celery Beat Scheduler │ ──> │ Python/Celery Workers │ ──>│ Meta WhatsApp │   │
│   │ Campaign Triggers     │     │ Redis Queue Consumers │    │ API Carrier   │   │
│   └───────────────────────┘     └───────────────────────┘    └───────────────┘   │
└──────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Enterprise Folder Structure

A production-ready folder directory hierarchy configured for clean separation of concerns:

```
├── .env.example                            # Schema for secure environment variables
├── ARCHITECTURE.md                         # [This File] System architecture and operations guide
├── package.json                            # Package specifications and scripts
├── server.ts                               # Full-Stack Node Express server entry & WS cluster
├── tsconfig.json                           # Strict TS compilation rule set
├── vite.config.ts                          # Client Bundler configuration 
├── src/                                    # Frontend Application Source Code
│   ├── App.tsx                             # Main UI Orchestrator and Route Manager
│   ├── main.tsx                            # React startup mounting anchor
│   ├── index.css                           # Tailwind CSS import directives & Poppins font assets
│   ├── types.ts                            # Unified shared database & interface types
│   ├── components/                         # Segmented, single-purpose components
│   │   ├── Analytics.tsx                   # Enterprise data visualizations (d3 / recharts)
│   │   ├── Campaigns.tsx                   # Outreach design console and automated blast engines
│   │   ├── Dashboard.tsx                   # Real-time high-level metric panels
│   │   ├── Interested.tsx                  # Active candidates and WS direct responses
│   │   ├── Login.tsx                       # High-fidelity JWT authorization gateway
│   │   └── Sidebar.tsx                     # Dynamic Slate navigation with 6 core screens
│   └── lib/
│       └── utils.ts                        # Shared standard visual classes
```

---

## 3. Database Schema Blueprint
Real-world schemas structured dynamically inside our Firestore database cluster for maximum referential integrity:

### **`admins` Document Schema**
```json
{
  "id": "ADMIN_GUID_37568",
  "email": "uabtechhub@gmail.com",
  "fullName": "Senior Administrator",
  "passwordHash": "a24f0c8e2394d678...", // Cryptographically salted sha256
  "salt": "f28e67a049cbde59",
  "createdAt": "2026-05-25T06:00:00Z"
}
```

### **`campaigns` Document Schema**
```json
{
  "id": "CAMP_ID_5829",
  "name": "Summer Data Analyst Drive 2026",
  "template": "Hello {name}, your candidature for {internship} role is approved!",
  "status": "active", // "draft", "active", "completed"
  "totalSent": 1280,
  "successfulSent": 1276,
  "interested": 354,
  "responseRate": 27.65,
  "createdAt": "2026-05-25T05:50:00Z"
}
```

### **`candidates` Document Schema**
```json
{
  "id": "CAND_ID_9823",
  "name": "Jane Doe",
  "phone": "+919876543210",
  "internshipType": "Data Analytics",
  "status": "Interested", // "Pending", "Sent", "Failed", "Interested", "Unsubscribed"
  "campaignId": "CAMP_ID_5829",
  "lastInteraction": "2026-05-25T05:54:10Z"
}
```

---

## 4. API Design Specifications

The platform is strictly bounded around clean, RESTful standards:

| Method | Endpoint | Description | Auth Required | Rate Limit Profile |
|--------|----------|-------------|---------------|-------------------|
| **POST** | `/api/auth/login` | Session Generation | Anonymous | 15 req/min |
| **POST** | `/api/auth/refresh` | JWT Token Rotation | Anonymous | 15 req/min |
| **POST** | `/api/auth/forgot-password` | Initiates password reset | Anonymous | 15 req/min |
| **GET** | `/api/dashboard/stats` | High-level metrics | Bearer | 200 req/min |
| **GET** | `/api/campaigns` | Retrieve all templates | Bearer | 200 req/min |
| **POST** | `/api/campaigns` | Generate new outreach | Bearer | 200/min |
| **GET** | `/api/candidates` | List of all candidates | Bearer | 200/min |

---

## 5. Backend Security Implementations

Standard features incorporated into our Node.js back-end to protect resources against bad actors:

1. **JWT Authentication & Rotation Pipeline**:
   - Short-lived Access Tokens (expired in 10 minutes) distributed to clients.
   - Cryptographically-secure 7-Day Rotated Refresh Tokens on each request.
   - Auto-detection of token reuse: if a token is executed twice, the entire family of tokens is instantly revoked.

2. **CORS Validation**:
   - Rejects unlisted cross-origins. Only permits authenticated exact match connections from local domains and standard Google Cloud Run app endpoints.

3. **CSRF Prevention Guard**:
   - Verifies Origin headers dynamically on all state-altering requests (`POST`, `PUT`, `DELETE`).

4. **Input Sanitization**:
   - Rejects prototype-pollution keys (`__proto__`, `constructor`).
   - Recursively escapes strings to avoid XSS injections.

5. **SQL Injection Cover**:
   - Strips malicious characters (`' " ; \ -`) on core API parameters.

---

## 6. Docker & Celery Production Deployment Setup

For local cluster development or production deployment:

### `docker-compose.yml`
```yaml
version: '3.8'

services:
  web:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - JWT_SECRET=${JWT_SECRET}
      - REFRESH_SECRET=${REFRESH_SECRET}
      - REDIS_URL=redis://redis:6379/0
    depends_on:
      - redis
    restart: always

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    restart: always

  celery_worker:
    build:
      context: ./workers
    command: celery -A task_manager worker --loglevel=info
    environment:
      - REDIS_URL=redis://redis:6379/0
    depends_on:
      - redis
    restart: always

volumes:
  redis_data:
```

### Celery Workhorse Task Config (`task_manager.py`)
```python
from celery import Celery
import requests

app = Celery('outreach_tasks', broker='redis://redis:6379/0', backend='redis://redis:6379/0')

@app.task(bind=True, max_retries=3)
def send_whatsapp_template_task(self, candidate_phone, candidate_name, template_body):
    """
    Sends premium Meta WhatsApp marketing notification templates
    with automated retry backoff curves.
    """
    url = f"https://graph.facebook.com/v17.0/META_PHONE_ID/messages"
    headers = {
        "Authorization": "Bearer META_API_TOKEN",
        "Content-Type": "application/json"
    }
    payload = {
        "messaging_product": "whatsapp",
        "to": candidate_phone,
        "type": "template",
        "template": {
            "name": "exposys_intern_outreach",
            "language": { "code": "en_US" },
            "components": [{
                "type": "body",
                "parameters": [
                    {"type": "text", "text": candidate_name}
                ]
            }]
        }
    }
    
    try:
        response = requests.post(url, json=payload, headers=headers)
        response.raise_for_status()
        return response.json()
    except Exception as exc:
        raise self.retry(exc=exc, countdown=2 ** self.request.retries)
```

---

## 7. Production Optimization Practices

To run the application at scale:
- **Build Compression**: Bundles all files into lightweight CJS using esbuild (`dist/server.cjs`) to skip filesystem lookups.
- **WebSocket Reconnection Curve**: Incorporates backoff intervals in the client-side scripts to avoid overloading the Node app.
- **Firestore Index Indexing**: Created multi-field compound indexes for high-volume filtering combinations.
- **Client Bundling**: Vite code split separates routing nodes into individual bundles loading dynamically at execution time.
