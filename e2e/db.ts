import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';

// Test-database helpers. Only used when E2E_DATABASE_URL points at a throwaway database;
// nothing here is part of the app or reachable from the production build.

export const sessionSecret = () => {
  const value = process.env.E2E_SESSION_SECRET;
  if (!value) throw new Error('E2E_SESSION_SECRET is not set (playwright.config.ts generates one per run)');
  return value;
};

export async function withDb<T>(fn: (client: pg.Client) => Promise<T>): Promise<T> {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) throw new Error('E2E_DATABASE_URL is not set');
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

export interface SeededUser {
  id: string;
  discordId: string;
  username: string;
  discriminator: string;
}

export async function seedUser(client: pg.Client, username: string): Promise<SeededUser> {
  const user = {
    id: 'e2e_' + randomBytes(8).toString('hex'),
    discordId: 'e2e-' + Date.now() + '-' + randomBytes(3).toString('hex'),
    username,
    discriminator: '0',
  };
  await client.query(
    'INSERT INTO "User" (id, "discordId", username, discriminator) VALUES ($1, $2, $3, $4)',
    [user.id, user.discordId, user.username, user.discriminator],
  );
  return user;
}

/** Inserts a session row the way connect-pg-simple stores it and returns the signed kle.sid cookie value. */
export async function seedSession(client: pg.Client, user: SeededUser): Promise<string> {
  const sid = randomUUID();
  const maxAge = 24 * 60 * 60 * 1000;
  const expires = new Date(Date.now() + maxAge);
  const sess = {
    cookie: { originalMaxAge: maxAge, expires: expires.toISOString(), secure: false, httpOnly: true, path: '/', sameSite: 'lax' },
    userId: user.id,
    user: { id: user.discordId, username: user.username, discriminator: user.discriminator, avatar: null, email: null },
  };
  await client.query('INSERT INTO "Session" (sid, sess, expire) VALUES ($1, $2, $3)', [sid, JSON.stringify(sess), expires]);
  // express-session / cookie-signature format: s:<sid>.<base64 HMAC-SHA256 without padding>
  const signature = createHmac('sha256', sessionSecret()).update(sid).digest('base64').replace(/=+$/, '');
  return encodeURIComponent('s:' + sid + '.' + signature);
}

export async function seedLayout(
  client: pg.Client,
  ownerId: string,
  layout: { name: string; description?: string; isPublic: boolean; data: unknown },
): Promise<string> {
  const id = 'e2e_' + randomBytes(8).toString('hex');
  await client.query(
    'INSERT INTO "Layout" (id, "ownerId", name, description, data, "isPublic", tags, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, now())',
    [id, ownerId, layout.name, layout.description ?? '', JSON.stringify(layout.data), layout.isPublic, ['e2e']],
  );
  return id;
}
