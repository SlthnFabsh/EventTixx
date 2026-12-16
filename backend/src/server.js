import { env } from './config/env.js';
import { app } from './app.js';
import { prisma } from './lib/prisma.js';
import { startOrderExpirationJob } from './jobs/expire-orders.js';
import { startEventStatusJob } from './jobs/event-status.js';
const server = app.listen(env.PORT, () => {
    console.log(`EventTixx API [${env.NODE_ENV}] running on ${env.API_URL} (port ${env.PORT})`);
});
const orderExpirationTask = startOrderExpirationJob();
const eventStatusTask = startEventStatusJob();
let shuttingDown = false;
const shutdown = async (signal, exitCode = 0) => {
    if (shuttingDown)
        return;
    shuttingDown = true;
    orderExpirationTask.stop();
    eventStatusTask.stop();
    console.log(`${signal} received, shutting down...`);
    const forceExit = setTimeout(() => {
        console.error('Shutdown timeout, forcing exit');
        process.exit(1);
    }, 10_000);
    forceExit.unref();
    server.close(async () => {
        await prisma.$disconnect();
        clearTimeout(forceExit);
        process.exit(exitCode);
    });
};
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
    console.error('Unhandled rejection:', reason);
});
process.on('uncaughtException', (error) => {
    console.error('Uncaught exception:', error);
    void shutdown('uncaughtException', 1);
});
