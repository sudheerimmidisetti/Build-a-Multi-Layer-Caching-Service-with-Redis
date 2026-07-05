# Multi-Layer Caching Service with Redis

A two-layer caching service built with Node.js, Express, and Redis. Requests go through an in-memory LRU cache (L1) first, then Redis (L2), and only hit the database when both layers miss. Includes distributed locking to prevent cache stampedes.

No third-party LRU packages were used — the LRU cache is built from scratch using a Hash Map and a Doubly Linked List.

---

## Table of Contents

- [Why Two Layers?](#why-two-layers)
- [Features](#features)
- [Architecture](#architecture)
- [Request Flow](#request-flow)
- [How It Works](#how-it-works)
- [Project Structure](#project-structure)
- [API Endpoints](#api-endpoints)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Testing the Service](#testing-the-service)
- [Performance Behavior](#performance-behavior)
- [Screenshots](#screenshots)
- [Future Improvements](#future-improvements)
- [What I Learned](#what-i-learned)
- [Challenges](#challenges)
- [Contributing](#contributing)
- [License](#license)
- [Author](#author)

---

## Why Two Layers?

A single Redis cache works fine for most apps. But Redis is still a network hop — it takes milliseconds. For hot keys that get thousands of reads per second, those milliseconds add up.

**L1 (In-Memory LRU)** sits inside the application process. Reads are sub-microsecond. No serialization, no network. The tradeoff is limited capacity and no sharing across instances.

**L2 (Redis)** is shared across all application instances. It survives app restarts. The tradeoff is the network round-trip and serialization cost.

By combining both, you get the speed of in-process memory for hot data and the durability and shareability of Redis for everything else.

---

## Features

| Feature | Description |
|---|---|
| **Custom LRU Cache** | Hand-rolled using Hash Map + Doubly Linked List. O(1) get and put. |
| **Redis Integration** | L2 cache with 30-second TTL, automatic serialization/deserialization. |
| **Cache Promotion** | L2 hits automatically get promoted into L1 for faster subsequent reads. |
| **Stampede Protection** | Redis-based distributed lock ensures only one process fetches from the database on a cold key. |
| **Metrics API** | Real-time counters for L1 hits, L2 hits, misses, evictions, and stampedes prevented. |
| **Cache Bypass** | Query parameter to skip both caches and force a fresh database fetch. |
| **Oracle Simulation** | Simulated database with a 2-second delay to make cache behavior observable. |
| **Docker Support** | One command to spin up the entire stack with Docker Compose. |
| **Production Structure** | MVC architecture with clear separation of concerns. |

---

## Architecture

```mermaid
graph TB
    Client["Client (curl / browser)"]
    API["Express API Layer"]
    L1["L1 Cache (In-Memory LRU)"]
    L2["L2 Cache (Redis)"]
    Lock["Redis Distributed Lock"]
    Oracle["Oracle (Simulated DB)"]

    Client -->|HTTP Request| API
    API --> L1
    L1 -->|HIT| API
    L1 -->|MISS| L2
    L2 -->|HIT + Promote to L1| API
    L2 -->|MISS| Lock
    Lock -->|Acquired| Oracle
    Lock -->|Blocked| L1
    Oracle -->|Write L2 + L1| API
    API -->|JSON Response| Client

    style L1 fill:#4ade80,color:#000
    style L2 fill:#60a5fa,color:#000
    style Lock fill:#fbbf24,color:#000
    style Oracle fill:#f87171,color:#000
```

---

## Request Flow

### Sequence Diagram

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API Controller
    participant CS as Cache Service
    participant L1 as L1 LRU Cache
    participant R as Redis (L2)
    participant LK as Lock Service
    participant O as Oracle DB

    C->>A: GET /data/:key
    A->>CS: getFromL1(key)
    CS->>L1: get(key)

    alt L1 Hit
        L1-->>CS: data
        CS-->>A: source: "l1"
        A-->>C: 200 JSON
    else L1 Miss
        CS->>R: GET key
        alt L2 Hit
            R-->>CS: data
            CS->>L1: put(key, data)
            Note over CS,L1: Promote to L1
            CS-->>A: source: "l2"
            A-->>C: 200 JSON
        else L2 Miss
            CS->>LK: acquire(key)
            alt Lock Acquired
                LK-->>CS: acquired: true
                CS->>O: fetchFromOracle(key)
                Note over O: 2 second delay
                O-->>CS: data
                CS->>R: SET key data EX 30
                CS->>L1: put(key, data)
                CS->>LK: release(key)
                CS-->>A: source: "oracle"
                A-->>C: 200 JSON
            else Lock Blocked
                LK-->>CS: waiting...
                Note over LK: Retry with cache recheck
                LK-->>CS: cacheHit from another process
                CS-->>A: source: "l2"
                A-->>C: 200 JSON
            end
        end
    end
```

---

## How It Works

### Cache Hit (L1)

The fastest path. The key exists in the in-memory LRU cache. No network call, no serialization. Data is returned directly from process memory.

### Cache Hit (L2)

The key is not in L1 but exists in Redis. Data is deserialized from Redis and returned. It also gets **promoted** — written into L1 so the next request for this key skips Redis entirely.

### Cache Miss

Both L1 and L2 are empty. The service acquires a distributed lock, fetches data from the Oracle (database), writes it to both Redis (L2) and the LRU cache (L1), then returns the response.

### Cache Stampede Prevention

Imagine 100 requests arrive simultaneously for a cold key. Without protection, all 100 would hit the database at the same time. That is a **cache stampede**.

This service prevents it using a Redis-based distributed lock:

1. The first request acquires the lock and fetches from Oracle.
2. Requests 2–100 fail to acquire the lock and wait.
3. Between retries, waiting requests recheck the cache.
4. Once request 1 writes the data, the waiting requests find it in cache and return immediately.

Only **one** database call happens. The rest are served from cache.

### Why TTL?

Redis entries expire after 30 seconds (configurable). Without TTL, stale data would live forever. TTL ensures data eventually refreshes from the source, even if no explicit invalidation happens.

### Why LRU?

The in-memory cache has a fixed capacity (default: 100 entries). When it is full, the **Least Recently Used** entry gets evicted. This keeps hot data in memory and naturally drops data nobody is reading.

The LRU is implemented with:
- **Hash Map** — O(1) key lookup
- **Doubly Linked List** — O(1) insertion, deletion, and reordering

No npm packages. No `Array.splice()`. Pure pointers.

---

## Project Structure

```
Build a Multi-Layer Caching Service with Redis/
├── api/
│   ├── controllers/
│   │   └── dataController.js
│   ├── middlewares/
│   │   └── errorHandler.js
│   └── routes/
│       └── index.js
│
├── cache/
│   ├── LRUCache.js
│   ├── Node.js
│   └── metrics.js
│
├── services/
│   ├── cacheService.js
│   ├── dataService.js
│   ├── lockService.js
│   ├── oracleService.js
│   └── redisService.js
│
├── config/
│   ├── env.js
│   └── redis.js
│
├── utils/
│
├── app.js
└── server.js
```

### Key Design Decisions

- **Controllers are thin.** They validate input and call a service. No business logic.
- **Services own the logic.** Each service has a single responsibility.
- **No circular dependencies.** The dependency graph flows one way: `controller → service → cache/config`.
- **ES Modules throughout.** `import/export` only, no `require()`.

---

## API Endpoints

### `GET /data/:key`

Fetch data for a given key through the two-layer cache.

**Response:**

```json
{
  "source": "l1",
  "data": {
    "key": "user:42",
    "value": "oracle_result_for_user:42",
    "timestamp": 1751723400000,
    "executionNumber": 1
  }
}
```

The `source` field tells you where the data came from: `"l1"`, `"l2"`, or `"oracle"`.

**Query Parameters:**

| Parameter | Type | Default | Description |
|---|---|---|---|
| `bypass_cache` | string | `"false"` | Set to `"true"` to skip both caches and fetch directly from Oracle. Still writes the result back to both layers. |

**Example:**

```bash
# Normal request (uses cache)
curl http://localhost:3000/data/user:42

# Bypass cache (force fresh fetch)
curl http://localhost:3000/data/user:42?bypass_cache=true
```

---

### `GET /metrics`

Returns real-time cache performance counters.

**Response:**

```json
{
  "l1_hits": 15,
  "l2_hits": 3,
  "cache_misses": 2,
  "stampedes_prevented": 8,
  "l1_evictions": 0
}
```

| Metric | What It Counts |
|---|---|
| `l1_hits` | Requests served from in-memory LRU cache |
| `l2_hits` | Requests served from Redis |
| `cache_misses` | Requests that went all the way to Oracle |
| `stampedes_prevented` | Lock retry attempts blocked (another process was already fetching) |
| `l1_evictions` | Entries evicted from L1 due to capacity limit |

---

### `GET /health`

Basic health check.

```json
{
  "status": "ok",
  "uptime": 42.123
}
```

---

## Getting Started

### Prerequisites

- **Node.js** >= 18.0.0
- **Redis** >= 6.0 (or Docker)
- **Docker & Docker Compose** (optional, for containerized setup)

### Clone the Repository

```bash
git clone https://github.com/<your-username>/multi-layer-cache-service.git
cd multi-layer-cache-service
```

### Option 1: Run with Docker (Recommended)

No need to install Redis locally. Docker handles everything.

```bash
docker compose up --build
```

The API will be available at `http://localhost:3000`.

To stop:

```bash
docker compose down
```

### Option 2: Run with Node.js

Make sure Redis is running locally on port 6379.

```bash
# Install dependencies
npm install

# Start the server
npm start

# Or start in watch mode (auto-restart on file changes)
npm run dev
```

---

## Environment Variables

Create a `.env` file in the project root or set these as environment variables:

```env
# Server
PORT=3000

# Redis Connection
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
REDIS_TTL=30                # L2 cache expiry in seconds

# LRU Cache
LRU_CAPACITY=100            # Max entries in L1

# Distributed Lock
LOCK_TIMEOUT=5000           # Lock expiry in ms
LOCK_RETRY_DELAY=100        # Wait between retries in ms
LOCK_MAX_RETRIES=50         # Max retry attempts

# Oracle Simulation
ORACLE_DELAY=2000           # Simulated DB latency in ms
```

> **Note:** When running with Docker Compose, `REDIS_HOST` should be set to `redis` (the service name), not `127.0.0.1`. The `docker-compose.yml` already handles this.

---

## Testing the Service

Start the service, then run these commands to verify each behavior.

### 1. First Request (Cache Miss → Oracle)

```bash
curl http://localhost:3000/data/product:1
```

Expected: `"source": "oracle"` — both caches are empty, so it hits Oracle. Takes ~2 seconds.

### 2. Second Request (L1 Hit)

```bash
curl http://localhost:3000/data/product:1
```

Expected: `"source": "l1"` — data was written to L1 on the first request. Instant response.

### 3. Check Metrics

```bash
curl http://localhost:3000/metrics
```

Expected: `l1_hits: 1`, `cache_misses: 1`.

### 4. Cache Bypass

```bash
curl "http://localhost:3000/data/product:1?bypass_cache=true"
```

Expected: `"source": "oracle"` — skips both caches, fetches fresh data. Takes ~2 seconds.

### 5. Test L2 (Redis) Cache

Restart the application (not Redis). The L1 cache is cleared, but Redis still has the data.

```bash
# Restart the app, then:
curl http://localhost:3000/data/product:1
```

Expected: `"source": "l2"` — L1 is empty after restart, but Redis still has it.

### 6. Test Stampede Prevention

Open multiple terminals and fire simultaneous requests for the same cold key:

```bash
# Terminal 1
curl http://localhost:3000/data/cold-key

# Terminal 2 (at the same time)
curl http://localhost:3000/data/cold-key

# Terminal 3 (at the same time)
curl http://localhost:3000/data/cold-key
```

Then check metrics:

```bash
curl http://localhost:3000/metrics
```

Expected: `cache_misses: 1` (only one Oracle call), `stampedes_prevented` > 0.

---

## Performance Behavior

| Scenario | What Happens | Response Time |
|---|---|---|
| **First request (cold key)** | L1 miss → L2 miss → Lock → Oracle → Write both layers | ~2 seconds (Oracle delay) |
| **Second request (same key)** | L1 hit | < 1 ms |
| **After app restart** | L1 miss → L2 hit (Redis) → Promote to L1 | ~5–15 ms (network to Redis) |
| **After Redis restart** | L1 miss → L2 miss → Lock → Oracle → Write both layers | ~2 seconds |
| **After Redis TTL expires (30s)** | L1 hit if still in memory, otherwise full miss flow | Depends on L1 state |
| **100 concurrent cold requests** | 1 fetches from Oracle, 99 wait and get served from cache | First: ~2s, rest: < 100ms |

---

## Future Improvements

- **Cache Invalidation API** — `DELETE /data/:key` to manually evict a key from both layers.
- **Authentication** — API key or JWT-based access control.
- **Prometheus Metrics** — Export counters in Prometheus format for production monitoring.
- **Grafana Dashboard** — Visualize hit rates, latency, and eviction trends.
- **Redis Cluster** — Support Redis Sentinel or Cluster mode for high availability.
- **Kubernetes Deployment** — Helm charts and horizontal pod autoscaling.
- **Write-Through / Write-Behind** — Support write operations, not just reads.
- **Per-Key TTL** — Allow different TTLs for different keys based on data type.

---

## What I Learned

- **LRU internals** — Building an LRU cache from scratch forces you to understand why the Hash Map + Doubly Linked List combination gives O(1) for every operation. It is one thing to know it theoretically, another to implement the pointer manipulation correctly.

- **Cache stampede is real** — Without locking, a cold key under load causes a thundering herd of database calls. The distributed lock with cache rechecking between retries is the standard fix.

- **Redis as more than a cache** — Using Redis `SET NX PX` for distributed locking, not just key-value storage. Same primitive, very different use case.

- **Separation of concerns pays off** — When the lock service needed a recheck callback, only two files changed. Everything else stayed untouched. That is the whole point of single-responsibility design.

- **Docker Compose health checks** — The app crashing on startup because Redis was not ready yet is a classic issue. `depends_on` with `condition: service_healthy` fixes it properly.

---

## Challenges

**Getting the LRU pointer operations right.** Off-by-one errors in doubly linked list manipulation are hard to spot. Sentinel head/tail nodes eliminated an entire class of null-check bugs.

**Lock retry without wasting time.** The naive approach is to retry the lock blindly. The better approach is to recheck the cache between retries — if another process already fetched the data, stop retrying and use the cache. This required passing a callback from `dataService` into `lockService`.

**Cache promotion ordering.** On an L2 hit, the data must be written to L1 _before_ returning the response. If you return first and write later (fire-and-forget), the next request might still miss L1.

**Redis reconnection handling.** The redis v4 client handles reconnection internally via `reconnectStrategy`, but it does not emit a `reconnecting` event like older versions. Getting the event listeners right required reading the actual library source.

---
