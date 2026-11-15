// Load environment files before anything else reads process.env.
// First file wins: .env.local overrides .env. On Vercel there are no files; variables come from the platform.
import { config } from 'dotenv';

config({ path: ['.env.local', '.env'], quiet: true });
