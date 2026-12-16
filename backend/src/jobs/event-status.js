import cron from 'node-cron';
import { syncScheduledEventStatuses } from '../services/events.service.js';

export const startEventStatusJob = () => {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const { started, finished } = await syncScheduledEventStatuses();
      if (started > 0 || finished > 0) {
        console.log(`Status event otomatis diperbarui: ${started} mulai, ${finished} selesai`);
      }
    } catch (error) {
      console.error('Gagal memperbarui status event otomatis:', error instanceof Error ? error.message : error);
    } finally {
      running = false;
    }
  };
  const task = cron.schedule('* * * * *', run);
  void run();
  return task;
};
