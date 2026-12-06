# Toopshine / TeamGenix

One repo, one Node server, one domain:

| URL | What |
| --- | --- |
| `https://www.toopshine.com/` | Store (`client/`) |
| `https://www.toopshine.com/admin` | Admin panel (`admin/`) |
| `https://www.toopshine.com/api/...` | API (`backend/`) |
| `https://www.toopshine.com/media/...` | Uploaded images (served by the API) |

The backend serves `client/dist` and `admin/dist` itself (`backend/src/static.js`), so the
frontends call `/api` on the same origin — no CORS setup and no `VITE_API_URL` needed.

## Deploy (Render, Railway, or a VPS)

- **Build command:** `npm run build`
- **Start command:** `npm start`
- **Node:** 20 or newer

### Environment variables (set them in the host's dashboard — never commit `.env`)

```
NODE_ENV=production
API_PUBLIC_URL=https://www.toopshine.com
CLIENT_URL=https://www.toopshine.com
ADMIN_URL=https://www.toopshine.com
MONGODB_URI=mongodb+srv://...            # e.g. MongoDB Atlas
JWT_ADMIN_SECRET=...                      # node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
DATA_ENCRYPTION_KEY=...                   # node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
RAZORPAY_KEY_ID= / RAZORPAY_KEY_SECRET= / RAZORPAY_WEBHOOK_SECRET=   # optional, live keys only
```

Most hosts set `PORT` themselves. See `backend/.env.example` for every option.
Razorpay webhook URL: `https://www.toopshine.com/api/v1/webhooks/razorpay`.

First deploy only: create the admin user with `npm run seed` (needs `SEED_ADMIN_EMAIL` /
`SEED_ADMIN_PASSWORD`) or `npm run create-admin`.

### VPS (Nginx in front)

Run `npm run build && npm start` with PM2, and proxy everything to the Node port:

```nginx
location / { proxy_pass http://127.0.0.1:5000; proxy_set_header Host $host; proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; proxy_set_header X-Forwarded-Proto $scheme; client_max_body_size 10m; }
```

## Local development

Run each app separately (`npm run dev` in `backend/`, `client/`, `admin/`).
The Vite dev servers proxy `/api` and `/media` to the backend on port 5000.
Store: http://localhost:5173 · Admin: http://localhost:5174/admin/
