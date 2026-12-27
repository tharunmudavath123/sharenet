import { readFileSync } from 'node:fs';
import 'dotenv/config';
import express from 'express';
import { resolve } from 'node:path';
import { createServer } from 'node:http';

const env = process.env;
env.CORS_ORIGIN ||= env.RENDER_EXTERNAL_URL;
env.ACCESS_TOKEN_EXPIRY ||= '15m';
env.REFRESH_TOKEN_EXPIRY ||= '7d';
const required = ['MONGODB_URI','ACCESS_TOKEN_SECRET','REFRESH_TOKEN_SECRET','RESEND_API_KEY','RESEND_FROM','CLOUDINARY_CLOUD_NAME','CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET'];
const missing = required.filter(key => !env[key]);
const site = express();
const server = createServer(site);
if (missing.length) {
    console.warn('Preview only. Missing settings:', missing.join(', '));
    site.use('/api', (_, res) => res.status(503).json({success:false, message:'ShareNet is in preview. Account and marketplace services are unavailable.'}));
} else {
    const { app } = await import('./src/app.js');
    const { connectDB } = await import('./src/db/index.js');
    const { initializeSocket } = await import('./src/socket.js');
    const { startReminderScheduler } = await import('./src/services/reminder.service.js');
    await connectDB();
    initializeSocket(server);
    startReminderScheduler();
    site.use(app);
    site.use('/api', (_,res) => res.sendStatus(404));
}
const dist = resolve('../ShareNet/dist');
site.get('/healthz', (_,res) => res.json({mode: missing.length ? 'preview' : 'full'}));
site.use(express.static(dist, {index:false}));
const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
const banner = '<aside role="status" style="position:fixed;bottom:0;left:0;right:0;z-index:9999;text-align:center;background:#312e81;color:white;padding:6px;font:14px system-ui">Preview only · Sign-in, listings and chat are unavailable.</aside>';
site.get('*', (_, res) => res.type('html').send(missing.length ? html.replace('</body>', banner + '</body>') : html));
server.listen(env.PORT || 8000, '0.0.0.0');
