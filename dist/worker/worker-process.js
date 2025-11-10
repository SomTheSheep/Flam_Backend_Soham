import { exec } from 'child_process';
import { getNextJob, updateJobState, moveJobToDlq } from '../queue/queue.js';
import { getConfig } from '../config/config.js';
const POLLING_INTERVAL = 2000; // Time to wait in ms when no jobs are found
/**
 * Executes the command specified in a job.
 * @param job The job to execute.
 */
async function processJob(job) {
    return new Promise((resolve) => {
        exec(job.command, async (error, stdout, stderr) => {
            const output = stdout || stderr;
            if (error) {
                console.log(`Job ${job.id} failed. Output: ${output.trim()}`);
                const newAttempts = job.attempts + 1;
                const maxRetries = getConfig('max-retries');
                if (newAttempts >= maxRetries) {
                    // Move to DLQ after exhausting retries
                    await moveJobToDlq({ ...job, attempts: newAttempts, output });
                }
                else {
                    // Update state to 'failed' for retry
                    await updateJobState(job.id, 'failed', output);
                }
            }
            else {
                // Mark job as completed
                console.log(`Job ${job.id} completed. Output: ${output.trim()}`);
                await updateJobState(job.id, 'completed', output);
            }
            resolve();
        });
    });
}
/**
 * The main worker loop.
 */
async function run() {
    console.log(`Worker process ${process.pid} started. Polling for jobs...`);
    let running = true;
    // Handlers for graceful shutdown
    const shutdown = () => {
        if (running) {
            console.log(`\nWorker ${process.pid} shutting down gracefully...`);
            running = false;
        }
    };
    process.on('SIGINT', shutdown); // Catches Ctrl+C
    process.on('SIGTERM', shutdown); // Catches kill commands
    // The main polling loop
    while (running) {
        try {
            const job = await getNextJob();
            if (job) {
                // Found a job, process it
                console.log(`Processing job ${job.id}: ${job.command}`);
                await processJob(job);
            }
            else {
                // No job found, wait before polling again to avoid busy-waiting
                if (running) {
                    await new Promise(resolve => setTimeout(resolve, POLLING_INTERVAL));
                }
            }
        }
        catch (error) {
            console.error('Error in worker loop:', error);
            // Wait before trying again to prevent fast failure loops
            if (running) {
                await new Promise(resolve => setTimeout(resolve, POLLING_INTERVAL));
            }
        }
    }
    console.log(`Worker ${process.pid} has stopped.`);
    process.exit(0);
}
// Start the worker
run();
//# sourceMappingURL=worker-process.js.map