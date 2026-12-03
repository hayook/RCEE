# MeetCode

A browser-based code execution platform that allows users to write,
compile and run C, Python, and JavaScript without installing a local development
environment.

---

### The challenge:

Securely execute untrusted, arbitrary code on the server at scale.

![Demo](./assets/demo.gif)

### Backend architecture

#### Overview

The backend consists of an API gateway responsible for request handling,
alongside one or more runner services responsible for code execution.


```
    [Client]           [Server]                [Runner(s)]
       |                  |                        |      
       |POST(code, lang)  |                        |      
       |----------------->|                        |      
       |                  |POST(jobId, code, lang) |      
       |                  |----------------------->|      
       |  (Accepted)      |<-----------------------|      
       |<-----------------|       (Accepted)       |      
       |                  |                        |      
       | [Active polling] |                        |      
       |                  |   (jobId, output)      |      
       |  GET(jobId)      |<-----------------------|      
       |----------------->|                        |      
       |<-----------------|                        |      
       |   (output)       |                        |      
       |                  |                        |      
       |                  |                        |      
```

#### Asynchronous job lifecycle

When a client submits the source code and the programming language, the server
creates a job entity with a uniq UUID, dispatches execution requests to a runner
service, and immediately responds to the client. This keeps job submission
non-blocking, the server does not hold the client connection open, and only
cares about request handling and not code execution.

The client implements a short polling mechanism, it tracks job execution, by
periodically asking the server for updates at regular intervals. Meanwhile, the
runner executes the job asynchronously inside a Docker container and sends the
execution results (stdout & stderr) to the server through a webhook callback.
The server validates incoming callbacks and updates the job state.

#### Bounded concurrency

As a safety mechanism to prevent server overload when handling concurrent
execution requests, the runner implements a job queue with a configurable limit
on the number of containers that can run in parallel.

### Security

#### Container isolation and hardening

- Each submission runs in a separate, temporary Docker container.
- The container runs as a non-root user with unnecessary system tools and package managers removed.
- The root filesystem is read-only, with only a size-limited temporary directory available for compilation and runtime files.
- All Linux capabilities are dropped and privilege escalation is disabled.

#### Resource limits

- Containers run with no network access.
- Memory, CPU, process count, and execution time are capped per container.

## Getting started

### Prerequisites

- Node.js (v18+)
- Docker

### Local development environment

**1. Build the Docker Sandbox Image**

```
docker build -t mc-sandbox ./docker-client/sandbox
```

**2. Start the runner service**
```
cd docker-client
npm install
# Run the runner service as root in development, to avoid complex host
# configurations required in a production environment.
sudo node app.js
```

**3. Start the web server**
```
cd server
npm install
npm run dev
```

**4. Start the frontend**

```
cd client
npm install
npm start
```
