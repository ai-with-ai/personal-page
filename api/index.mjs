// Vercel serverless entry: runs the Express app (API + Angular SSR) built by `ng build`.
import { reqHandler } from '../dist/portfolio/server/server.mjs';

export default reqHandler;
