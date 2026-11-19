# Don't Whale

Don't Whale is a personal finance and community web application. Users can manage budgets and expenses, create posts, comment, and maintain profiles. Admin and moderator tools are available for site management.

## Features

- User registration and login
- Budget and expense tracking
- Community posts, comments, and public profiles
- Admin and moderator dashboard

## Tech stack

- Frontend: React, Vite, React Router, and Tailwind CSS
- Backend: Node.js, Express, and MySQL

## Prerequisites

- Node.js and npm
- MySQL

## Local development

### 1. Configure the backend

Create `server/.env` with your local settings:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
DB_HOST=localhost
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=dont_whale
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
```

Create the MySQL database and configure its schema before starting the API. This repository does not currently include database migrations or a schema file.

Install dependencies and run the API:

```powershell
cd server
npm install
npm run dev
```

The API listens on `http://localhost:5000` by default. Its health endpoint is `http://localhost:5000/api/health`.

### 2. Configure the frontend

Optionally create `client/.env.local` to set the API URL (the default is shown):

```env
VITE_API_URL=http://localhost:5000/api
```

In another terminal:

```powershell
cd client
npm install
npm run dev
```

Vite prints the local frontend URL when it starts.

## Checks

Run these from their respective directories:

```powershell
npm run lint
npm run build
```

Do not commit `.env` files or real credentials.
