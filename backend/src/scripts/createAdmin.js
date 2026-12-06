/**
 * Create or reset an admin from the command line (works even when locked out):
 *   node src/scripts/createAdmin.js admin@teamgenix.in "Strong password 123" "Owner Name"
 * Resetting a password also signs out every session and clears any lock / 2FA.
 */
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { Admin } from '../models/index.js';
import { BCRYPT_ROUNDS, zPassword } from '../routes/admin/auth.js';

const [email, password, name = 'Admin'] = process.argv.slice(2);
if (!email || !password) {
  console.error('Usage: node src/scripts/createAdmin.js <email> <password> [name]');
  process.exit(1);
}
const pw = zPassword.safeParse(password);
if (!pw.success) {
  console.error('Password:', pw.error.issues[0].message);
  process.exit(1);
}

await connectDB();
const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
const existing = await Admin.findOne({ email: email.toLowerCase() });
if (existing) {
  existing.passwordHash = passwordHash;
  existing.tokenVersion = (existing.tokenVersion ?? 0) + 1;
  existing.failedLogins = 0;
  existing.lockUntil = undefined;
  existing.totpEnabled = false;
  existing.totpSecretEnc = undefined;
  existing.active = true;
  await existing.save();
  console.log(`✓ password reset for ${existing.email} (2FA cleared, all sessions signed out)`);
} else {
  await Admin.create({ email: email.toLowerCase(), name, passwordHash, role: 'owner' });
  console.log(`✓ admin created: ${email.toLowerCase()}`);
}
await disconnectDB();
