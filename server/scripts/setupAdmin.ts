import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { db } from '../db/store.ts';
import type { UserRecord } from '../../src/types/trade.ts';

async function main() {
  await db.init();
  const email = process.env.ADMIN_EMAIL || process.argv[2];
  const password = process.env.ADMIN_PASSWORD || process.argv[3];
  const fullName = process.env.ADMIN_NAME || process.argv[4] || 'Platform Super Admin';

  if (!email || !password) {
    console.error('Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run setup:admin');
    console.error('Or: tsx server/scripts/setupAdmin.ts <email> <password> [fullName]');
    process.exit(1);
  }

  const existing = await db.findOne<UserRecord>('Users', (u) => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    console.log(`Admin user ${email} already exists.`);
    process.exit(0);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const admin = await db.insert<Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Users',
    {
      email: email.toLowerCase(),
      passwordHash,
      fullName,
      role: 'super_admin',
      permissions: ['*'],
      emailVerified: true,
      language: 'en',
      active: true,
    },
    'usr'
  );

  console.log(`Super Admin initialized: ${admin.email} (id: ${admin.id})`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
