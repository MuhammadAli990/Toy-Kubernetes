# 🧸 Toy Kubernetes

A lightweight, experimental container orchestration system built with Node.js. Inspired by Kubernetes, simplified for learning and prototyping.

---

## Features

- Spin up containers using:
  - Docker image
  - Commands
  - Environment variables
  - No of replicas (1, 2, 3, ...)
- Express API to submit and manage jobs
- PostgreSQL database (via Drizzle ORM) for job state management
- Background schedulers powered by BullMQ + Valkey
- Automatic retry of failed containers (basic orchestration behavior)
- Cleanup of completed and failed containers

---

## Architecture Overview

### 1. API Layer

- Accepts job requests from users
- Stores jobs in PostgreSQL with initial state: ```submitted```

---

### 2. Job Lifecycle

Jobs move through the following states:
- submitted → runable → running → completed / failed

---

### 3. Background Schedulers

There are **three schedulers**, each running periodically as background jobs:


####  1. JobDispatcher

- Scans for jobs with state: `submitted`
- Checks if enough compute resources are available *(currently TODO)*
- If yes:
  - Marks job as `runable`

- Also:
  - Retries `failed` jobs by moving them back to `runable` (if resources allow)


####  2. JobCRI (Container Runtime Interface)

- Scans for jobs with state: `runable`
- Ensures the required docker image is available:
    - Checks if the image exists locally
    - If not, pulls the image from internet
- Spins up container using **dockerode**
- Uses configuration from job:
  - Image
  - Command
  - Environment variables
- Updates job state to: ```running```

####  3. JobWatcher

- Monitors running containers
- If container exits:
  - Exited gracefully - mark job as `completed`
  - Crashed - mark job as `failed`
- Removes containers after completion/failure

---

## Orchestration Behavior

- Failed jobs are automatically retried (like Kubernetes restart policies)
- Retries create **new containers** with the same configuration
- Ensures resilience in case of crashes

---

## Tech Stack

- **Node.js**
- **Express**
- **PostgreSQL**
- **Drizzle ORM**
- **BullMQ**
- **Valkey** (Redis-compatible queue backend)
- **Dockerode** (Docker API client)






