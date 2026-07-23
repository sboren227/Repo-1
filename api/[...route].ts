/**
 * Vercel Serverless Function entry point for PreQual API.
 *
 * This file catches all /api/* requests when deployed to Vercel.
 * It imports the Hono app from backend/src/app.ts and exports it
 * using the hono/vercel adapter for Vercel's Node.js runtime.
 */
import { handle } from 'hono/vercel';
import app from '../backend/src/app';

export default handle(app);
