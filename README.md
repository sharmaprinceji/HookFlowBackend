 
# HookFlow – Webhook Management & AI-Powered Troubleshooting Platform

**Live Application:** http://13.205.147.107/

## 1. About HookFlow

HookFlow is a webhook management and event delivery platform that helps developers and businesses send, manage, monitor, and troubleshoot webhook events from one centralized system.

In modern applications, different services need to communicate with each other. For example, when a customer places an order in an e-commerce application, the system may need to notify inventory, payment, shipping, and notification services.

Managing these webhook integrations independently can become difficult. Developers must handle failed requests, retries, duplicate events, delivery monitoring, and debugging.

**HookFlow solves this problem by providing a centralized webhook infrastructure.**

Instead of implementing webhook delivery and monitoring separately in every application, developers can integrate their applications with HookFlow.

## 2. How Does HookFlow Work?

Let's understand with a real-world example.

Imagine an e-commerce company called `ShopKart`.

When a customer places an order, ShopKart generates an event:

`order.created`

ShopKart sends this event to HookFlow. HookFlow identifies the registered webhook subscriptions and delivers the event payload to the corresponding services.

### Example workflow

1. A developer registers an account on HookFlow.
2. The developer creates an API key.
3. The developer registers webhook endpoints.
4. The application sends an event to HookFlow.
5. HookFlow validates and processes the event.
6. The event is published for background processing.
7. Workers deliver the event to subscribed endpoints.
8. HookFlow records delivery results.
9. Failed deliveries can be retried and investigated.

### Architecture overview

```text
                Client Application
                  (ShopKart)
                      |
                      |
               Send Event
                      |
                      v
                HookFlow API
                      |
               Authentication
                      |
               Event Processing
                      |
                      v
                 Redis / Queue
                      |
                      v
               Background Worker
                      |
             Find Subscriptions
                      |
          +-----------+-----------+
          |           |           |
          v           v           v
      Inventory    Shipping    Notification
       Service      Service       Service
          |           |           |
          +-----------+-----------+
                      |
                      v
               Delivery Results
                      |
                      v
              Monitoring & Logs
```

## 3. How Is HookFlow Useful in Real-World Applications?

### E-commerce platforms
- Notify inventory services when an order is created.
- Notify shipping services when payment is completed.
- Send order updates to customer notification systems.

### Payment platforms
- Notify applications about successful payments.
- Send payment failure events.
- Notify systems about refunds and transaction updates.

### SaaS applications
- Send user registration events.
- Notify connected applications about subscription changes.
- Integrate external services without building custom delivery infrastructure.

### Developer platforms
- Manage multiple webhook endpoints.
- Monitor delivery status.
- Investigate failed webhook requests.
- Handle retry and failure workflows.

## 4. Key Features

### Authentication and Authorization
- User registration and login.
- JWT-based authentication.
- Access and refresh token handling.
- Protected API routes.
- Session management.

### API Key Management
- Create and manage API keys.
- Authenticate external applications.
- Secure event ingestion.

### Webhook Management
- Register webhook endpoints.
- Subscribe to specific event types.
- Manage webhook configurations.

### Event Management
- Receive events from external applications.
- Process event payloads.
- Support idempotency keys to help prevent duplicate event processing.

### Background Processing
- Queue-based event processing.
- Asynchronous webhook delivery.
- Background workers for delivery operations.

### Delivery Management
- Track webhook delivery results.
- Store response information.
- Identify failed requests and delivery errors.

### Retry Mechanism
- Handle temporary delivery failures.
- Retry failed webhook deliveries according to the configured retry policy.

### Dead Letter Queue (DLQ)
- Keep repeatedly failed jobs available for investigation.
- Support failure-management workflows.

### Rate Limiting
- Redis-backed rate limiting.
- Protect APIs from excessive requests.

### Audit Logs
- Track important user activities.
- Maintain an activity history for debugging and monitoring.

### Metrics and Monitoring
- Monitor delivery activity.
- Retrieve delivery-related metrics.
- Inspect application health.

### AI-Powered Troubleshooting
HookFlow also includes an AI integration designed to make webhook troubleshooting easier.

Developers can ask questions in natural language, such as:

- Why did my webhook delivery fail?
- Show my failed deliveries.
- Explain the delivery timeline.
- Help me understand my delivery metrics.

The AI agent can use approved backend tools through the Model Context Protocol (MCP) to retrieve relevant information and explain the results.

## 5. AI Integration Architecture

HookFlow uses an AI agent to provide a conversational interface for webhook troubleshooting.

```text
             React Frontend
                   |
                   v
              AI API Endpoint
                   |
                   v
           TypeScript AI Agent
                   |
                   v
             OpenAI API
                   |
                   v
               MCP Client
                   |
                   v
               MCP Server
                   |
          +--------+--------+
          |        |        |
          v        v        v
       Failed   Delivery   Timeline
      Deliveries Metrics    Tools
          |        |        |
          +--------+--------+
                   |
                   v
            HookFlow Services
                   |
                   v
             Database / Redis
```

### Technologies used in AI integration

- **OpenAI API:** Understands user questions and generates responses.
- **MCP:** Connects the AI agent with approved HookFlow tools.
- **TypeScript:** Implements the agent and backend integration.
- **Qdrant:** Provides vector database infrastructure for potential knowledge retrieval and RAG workflows.
- **Redis:** Supports conversation-related state and coordination where configured.
- **SSE:** Allows responses to be streamed to the frontend.

The AI agent is designed to retrieve information through controlled tools rather than having unrestricted database access.

## 6. Technology Stack

### Backend

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| TypeScript | Type-safe development |
| Express.js | REST API framework |
| MongoDB | Persistent data storage |
| Redis | Caching and queue infrastructure |
| BullMQ | Background job processing |
| JWT | Authentication |
| PM2 | Process management |

### Frontend

| Technology | Purpose |
|---|---|
| React.js | User interface |
| Vite | Frontend development and build |
| Axios | HTTP communication |

### AI and Infrastructure

| Technology | Purpose |
|---|---|
| OpenAI API | AI-powered responses |
| MCP | AI-to-backend tool integration |
| Qdrant | Vector database infrastructure |
| Server-Sent Events | Streaming AI responses |
| Docker | Running infrastructure services |
| Nginx | Reverse proxy and frontend serving |
| AWS EC2 | Backend deployment and hosting |

## 7. Project Setup and Installation

Follow these instructions to run HookFlow on your local machine.

### Prerequisites

Install the following:

- Node.js 22 or later
- npm
- Git
- MongoDB (local installation or MongoDB Atlas)
- Redis
- Docker (for running services such as Qdrant)

Check your installed versions:

```bash
node --version
npm --version
git --version
```

### Step 1: Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd HookFlow
```

If your backend and frontend are in separate repositories, clone each repository separately.

### Step 2: Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Install dependencies:

```bash
npm ci
```

Create your environment file:

```bash
cp .env.example .env
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
```

Configure your environment variables using the names required by the project's `src/config/env.ts` file.

Typical configuration values include:

```env
PORT=5000

MONGODB_URI=your_mongodb_connection_string

REDIS_URL=redis://localhost:6379

JWT_ACCESS_SECRET=your_access_secret
JWT_REFRESH_SECRET=your_refresh_secret

OPENAI_API_KEY=your_openai_api_key
```

**Important:** This is an illustrative environment template. Check your actual environment validation file and add all required variables, including any MCP or Qdrant configuration. Never commit your real `.env` file or API keys.

### Step 3: Start Redis

If Redis is installed locally, start the Redis server.

Alternatively, use Docker:

```bash
docker run -d \
  --name hookflow-redis \
  -p 6379:6379 \
  redis:7-alpine
```

Verify Redis:

```bash
redis-cli ping
```

Expected response:

```text
PONG
```

### Step 4: Start Qdrant

If you want to run the Qdrant infrastructure locally:

```bash
docker run -d \
  --name hookflow-qdrant \
  -p 6333:6333 \
  -p 6334:6334 \
  qdrant/qdrant
```

Qdrant dashboard:

http://localhost:6333/dashboard

### Step 5: Start the Backend

Run the development server using the script defined in your backend `package.json`:

```bash
npm run dev
```

If no development script is configured, the project has also been run using:

```bash
npx tsx watch src/server.ts
```

For production build:

```bash
npm run build
```

Start the compiled server:

```bash
node dist/server.js
```

The backend runs on:

```text
http://localhost:5000
```

### Step 6: Frontend Setup

Open another terminal:

```bash
cd frontend/HookFlowFrontend
```

Install dependencies:

```bash
npm ci
```

Create the frontend environment file:

```bash
cp .env.example .env
```

Configure the API base URL:

```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

Use the exact variable name expected by your frontend code.

Start the frontend:

```bash
npm run dev
```

The Vite development server will show the local URL in your terminal, usually:

```text
http://localhost:5173
```

### Step 7: Verify the Application

Open the frontend in your browser:

```text
http://localhost:5173
```

Check the backend health endpoint:

```bash
curl http://localhost:5000/api/v1/health
```

The backend root endpoint can also be checked:

```bash
curl http://localhost:5000/
```

## 8. Useful Development Commands

### Backend

```bash
npm ci
npm run dev
npm run build
```

### Frontend

```bash
npm ci
npm run dev
npm run build
```

### Redis

```bash
docker start hookflow-redis
docker stop hookflow-redis
```

### Qdrant

```bash
docker start hookflow-qdrant
docker stop hookflow-qdrant
```

## 9. Live Deployment

HookFlow is deployed on AWS EC2.

**Live Application:**

http://13.205.147.107/

### Deployment Architecture

```text
             Internet
                 |
                 v
             AWS EC2
                 |
                 v
               Nginx
                 |
          +------+------+
          |             |
          v             v
     React Frontend   Express API
       Static Files    Port 5000
                           |
                    +------+------+
                    |             |
                    v             v
                 MongoDB        Redis
                                  |
                                  v
                                BullMQ
```

The backend is managed using PM2, and Nginx serves the frontend and forwards API requests to the backend.

## 10. Future Improvements

Potential improvements for HookFlow include:

- Advanced webhook analytics and dashboards.
- More configurable retry policies.
- Webhook signing and signature verification.
- Improved delivery replay and failure investigation.
- Advanced AI troubleshooting workflows.
- Knowledge-base-based RAG using Qdrant.
- Human approval for sensitive AI actions.
- Multi-tenant access control and advanced security.

## 11. Why HookFlow?

HookFlow demonstrates practical backend engineering concepts, including:

- REST API development.
- Authentication and authorization.
- Event-driven architecture.
- Asynchronous job processing.
- Redis and BullMQ integration.
- Reliable webhook delivery.
- Idempotency and retry handling.
- Monitoring and audit logging.
- AI agents and MCP integration.
- Cloud deployment using AWS EC2 and Nginx.

It is designed to demonstrate how a real-world webhook infrastructure product can be built using modern backend technologies.

---

**Live Demo:** http://13.205.147.107/

**Project:** HookFlow – Webhook Management & AI-Powered Troubleshooting Platform
