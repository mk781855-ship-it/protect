# protected-script-server

Simple Node/Express example to serve a password-protected userscript. Features:
- `/init-password` : set initial password (only works if not already set)
- `/login` : exchange password for a short-lived JWT
- `/script` : GET the protected userscript (requires Authorization: Bearer <token>)
- `/change-password` : change password (requires valid token) and increments password version (pv) to invalidate old tokens

**Important security notes**
- Do NOT embed raw passwords in client-side userscripts.
- Keep `JWT_SECRET` and other secrets as environment variables.
- Use HTTPS in production.

See index.js for full behavior.

