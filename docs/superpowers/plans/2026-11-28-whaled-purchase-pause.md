# Whaled Local Llama Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task.

**Goal:** Run Whaled with Llama on the developer's computer, without an OpenAI API key or Firebase Function.

**Architecture:** The signed-in client reads its own Firestore finance records, reduces them to totals, and sends a structured request to Ollama through Vite's local proxy. The coach appears only in local development.

**Tech Stack:** React, Firestore, Vite, Ollama, Llama 3.2 3B.

**Spec:** `docs/superpowers/specs/2026-11-28-whaled-purchase-pause-design.md`

## Tasks

- [x] Test the budget summary, missing values, Ollama request, and structured response parser in `client/tests/whaled.test.js`.
- [x] Implement those pure functions in `client/src/utils/whaled.js`.
- [x] Test the local request and ownership check in `client/tests/whaledApi.test.js`.
- [x] Replace the OpenAI request with client Firestore reads and local Ollama in `client/src/api/whaled.js`.
- [x] Point the Vite proxy at Ollama and show the Whaled action only in local development.
- [x] Remove Whaled's Firebase Function, secret, and Hosting rewrite.
- [x] Document local setup and verify tests, lint, and build.
