# Architecture
React (frontend/) talks to FastAPI (backend/) over REST at /api/v1. The two are independent.
Core code is programme-agnostic; Python content will live in content/.
Folders from the specification (features/, services/, models/, content/ and so on) are added when they first hold code.
TanStack Query, React Hook Form, Zod, Recharts and date-fns are added in the phases that use them.
In development, Vite proxies /api to the backend on port 8000; production needs the same origin for both.

Offline: the service worker (production build only) caches the app's own files, never API responses. Successful GETs are copied to IndexedDB by the API client and cleared on sign-out. To try it: `npm run build && npx vite preview`, with the backend running.

Sync: each offline change has a UUID; the server records applied IDs, so resends do nothing. Conflict policy for progress: if the server record changed after the offline edit began, it is not overwritten; the owner chooses to keep or discard the offline version.
