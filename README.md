# AlgoHire

AI-powered DSA interview and technical assessment platform.

## Overview

AlgoHire is a commercial SaaS platform designed to
automate technical coding interviews through adaptive AI
interviewers, secure code execution, performance evaluation,
and recruiter analytics.

## Architecture

- React and TypeScript frontend
- Node.js and Express API
- Independently deployable AI worker
- Isolated Java code execution worker
- PostgreSQL and Prisma (planned)
- Redis and BullMQ (planned)
- Razorpay subscriptions (planned)

## Project Structure

- apps/web: Frontend application
- apps/api: Main backend API
- apps/ai-worker: AI interview processing
- apps/code-runner: Code execution processing
- packages/config: Environment configuration
- packages/contracts: Shared schemas and types
- packages/logger: Structured logging

## Getting Started

Requirements:

- Node.js 22 or above (Node.js 24 recommended)
- npm
- Git

Install dependencies:

```bash
npm ci
```

Start the API:

```bash
npm run dev:api
```

Start the frontend in a separate terminal:

```bash
npm run dev:web
```

## Quality Checks

```bash
npm run verify
```

## Development Status

M1: Project foundation and monorepo setup.

AI interviews, database integration, secure code execution,
and billing will be implemented during subsequent milestones.
