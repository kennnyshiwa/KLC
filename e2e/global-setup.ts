import { seedLayout, seedUser, withDb } from './db';

// Seeds one public layout so the gallery flows have data in an empty test database.
export default async function globalSetup() {
  await withDb(async (client) => {
    const owner = await seedUser(client, 'e2e-gallery-owner');
    await seedLayout(client, owner.id, {
      name: 'E2E Public Seed ' + Date.now(),
      description: 'Seeded by the Playwright smoke suite',
      isPublic: true,
      data: {
        meta: { name: 'E2E Public Seed' },
        keys: [
          { id: 'seed_q', x: 0, y: 0, width: 1, height: 1, labels: ['Q'], color: '#f9f9f9', profile: 'OEM' },
          { id: 'seed_w', x: 1, y: 0, width: 1, height: 1, labels: ['W'], color: '#f9f9f9', profile: 'OEM' },
          { id: 'seed_sp', x: 0, y: 1, width: 2, height: 1, labels: [''], color: '#cccccc', profile: 'OEM' },
        ],
      },
    });
  });
}
