import { Command } from 'commander';
import { enqueueJob, getJobs, getDlqJobs, retryDlqJob } from '../queue/queue.js';
import { startWorkers, stopWorkers } from '../worker/worker.js';
import { getConfig, setConfig } from '../config/config.js';
export function setupCommands(program) {
    program
        .command('enqueue <jobJson>')
        .description('Add a new job to the queue')
        .action(async (jobJson) => {
        try {
            const job = JSON.parse(jobJson);
            const id = await enqueueJob(job);
            console.log(`Job enqueued with ID: ${id}`);
        }
        catch (error) {
            console.error('Failed to enqueue job:', error);
        }
    });
    const worker = program.command('worker').description('Manage workers');
    worker
        .command('start')
        .description('Start one or more workers')
        .option('-c, --count <number>', 'Number of workers to start', '1')
        .action(async (options) => {
        const count = parseInt(options.count, 10);
        console.log(`Starting ${count} worker(s)...`);
        await startWorkers(count);
    });
    worker
        .command('stop')
        .description('Stop running workers gracefully')
        .action(async () => {
        console.log('Stopping workers...');
        await stopWorkers();
    });
    program
        .command('status')
        .description('Show summary of all job states & active workers')
        .action(async () => {
        const pending = (await getJobs('pending')).length;
        const processing = (await getJobs('processing')).length;
        const completed = (await getJobs('completed')).length;
        const failed = (await getJobs('failed')).length;
        const dead = (await getDlqJobs()).length;
        console.log('Job Status:');
        console.log(`  Pending: ${pending}`);
        console.log(`  Processing: ${processing}`);
        console.log(`  Completed: ${completed}`);
        console.log(`  Failed: ${failed}`);
        console.log(`  Dead Letter Queue: ${dead}`);
    });
    program
        .command('list')
        .description('List jobs by state')
        .option('-s, --state <state>', 'Job state to list', 'pending')
        .action(async (options) => {
        const jobs = await getJobs(options.state);
        console.log(JSON.stringify(jobs, null, 2));
    });
    const dlq = program.command('dlq').description('Manage the Dead Letter Queue');
    dlq
        .command('list')
        .description('View DLQ jobs')
        .action(async () => {
        const jobs = await getDlqJobs();
        console.log(JSON.stringify(jobs, null, 2));
    });
    dlq
        .command('retry <jobId>')
        .description('Retry a DLQ job')
        .action(async (jobId) => {
        await retryDlqJob(jobId);
    });
    const config = program.command('config').description('Manage configuration (retry, backoff, etc.)');
    config
        .command('set <key> <value>')
        .description('Set a configuration value')
        .action((key, value) => {
        setConfig(key, value);
        console.log(`Configuration updated: ${key} = ${value}`);
    });
    config
        .command('get <key>')
        .description('Get a configuration value')
        .action((key) => {
        const value = getConfig(key);
        console.log(`${key} = ${value}`);
    });
}
//# sourceMappingURL=commands.js.map