# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A small TODO app (Next.js Pages Router, React, Material UI) used as a teaching/demo workload for container, Kubernetes and OpenShift deployment. Todos are persisted in IBM Cloudant (CouchDB-compatible). JavaScript only — there is no test suite.

## Commands

- `npm run dev` — dev server on http://localhost:3000
- `npm run debug` — dev server with `--inspect`
- `npm run build` / `npm start` — production build / serve
- `npm run lint` — `next lint` (config in `.eslintrc.json`)
- `docker build . -t todo-app` then `docker run -p 3000:3000 --name todo-app todo-app` (the container still needs the `CLOUDANT_*` env vars)
- `/health` is rewritten to `/api/health` (returns `{status:"ok"}`) and is used for probes.

## Configuration

Local dev needs `.env.local` (git-ignored) with `CLOUDANT_URL`, `CLOUDANT_APIKEY`, `CLOUDANT_DB_NAME`. `lib/cloudant.js` throws at import time if any is missing, so the DB API route fails to load without them. `BASE_PATH` (optional) sets the Next.js `basePath` for hosting under a sub-path; `next.config.js` forwards only `BASE_PATH` through `env`. Don't add `CLOUDANT_*` there: Next.js inlines `env` values at build time, which overrides the runtime ConfigMap/Secret in Kubernetes/OpenShift and bakes credentials into the image.

## Architecture

- **Frontend**: `pages/index.js` is the only page and holds all state and CRUD logic (`onCreate`, `onToggle`, `onDelete`); `components/` (`NavBar`, `TodoAdd`, `TodoList`) are presentational. After every mutation the page re-fetches the full list rather than updating local state.
- **Storage switch**: `storePath` at the top of `pages/index.js` selects the backend API route — `'dbTodoStore'` (Cloudant) or `'todoStore'` (in-memory, seeded from `pages/api/data/devTodos.js`, lost on restart). Both routes expose the same REST contract on one endpoint (GET/POST/PUT/DELETE, JSON body sent as a string and `JSON.parse`d server-side) and respond `{message, success}`; for GET, `message` is `{list: [...]}`. Keep the two in sync when changing the contract.
- **Cloudant access**: `lib/cloudant.js` exports `connectToDatabase()`, which caches a single `CloudantV1` client (IAM auth) at module level. `pages/api/dbTodoStore.js` maps GET→`postAllDocs`, POST→`postDocument`, PUT→`putDocument`, DELETE→`deleteDocument` (needs `_id` + `_rev`). Todos are plain docs with a client-generated uuid `_id`, `text`, `finished`.
- **Base URL**: `index.js` prefixes API calls with `process.env.BASE` (not `BASE_PATH`) — be aware of this mismatch if working on sub-path hosting.

## Deployment manifests

The repo carries several parallel, partly redundant ways of deploying the same app; pick the one relevant to the task rather than editing all:

- `Dockerfile` — multi-stage build on Red Hat UBI8 `nodejs-20` images, runs as non-root UID 1001, `npm ci` then `npm run build`. Uses Next.js `output: 'standalone'`, so the runner stage copies only `.next/standalone`, `.next/static` and `public/` and starts with `node server.js` (not `npm start`). `Dockerfile_alpine` is an older alternative.
- `kubernetes/`, `db_k8s/`, `k8s-ingress/` — plain Kubernetes manifests (numbered in apply order) for app, DB config/secret, and ingress.
- `openshift/` — OpenShift templates (`template/`), `deploy-todo.sh -i <instance> -p <project> -d <db>` to stamp out an instance, and `openshift.md`. Uses ImageStream + BuildConfig (git → Dockerfile build).
- `oc-kustomize/` — kustomize `base/` with an `overlays/rp` overlay; render with `cd oc-kustomize/build && kubectl kustomize ../overlays/rp > out.yaml`.
