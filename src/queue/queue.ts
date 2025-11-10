import { openDb } from '../db/database.js';
import type { Job, JobState } from '../models/job.js';
import { getConfig } from '../config/config.js';

export async function enqueueJob(job: Partial<Job>): Promise<string> {
  const db = await openDb();
  const id = job.id || `job-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  const now = new Date().toISOString();
  
  await db.run(
    'INSERT INTO jobs (id, command, state, attempts, max_retries, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    id,
    job.command,
    'pending',
    0,
    job.max_retries || 3,
    now,
    now
  );

  await db.close();
  return id;
}

export async function getNextJob(): Promise<Job | undefined> {
    const db = await openDb();
    const now = new Date().toISOString();
    // Atomically find and update the next available job to 'processing'
    // This prevents multiple workers from grabbing the same job.
    let job: Job | undefined;
    try {
        await db.run('BEGIN');
        job = await db.get<Job>(
            `SELECT * FROM jobs 
             WHERE state = 'pending' OR (state = 'failed' AND retry_at <= ?)
             ORDER BY created_at ASC 
             LIMIT 1`,
             now
        );

        if (job) {
            await db.run(
                "UPDATE jobs SET state = 'processing', updated_at = ? WHERE id = ?",
                new Date().toISOString(),
                job.id
            );
        }
        await db.run('COMMIT');
    } catch (e) {
        await db.run('ROLLBACK');
        console.error('Failed to get next job', e);
    } finally {
        await db.close();
    }
    
    if (job) {
        // Return the job with the state updated to 'processing'
        return { ...job, state: 'processing' };
    }
    return undefined;
}

export async function updateJobState(id: string, state: JobState, output?: string) {
    const db = await openDb();
    const now = new Date().toISOString();

    if (state === 'failed') {
        const job = await db.get<Job>('SELECT * FROM jobs WHERE id = ?', id);
        if (job) {
            const newAttempts = job.attempts + 1;
            const backoffBase = getConfig('backoff-base') as number;
            const delay = Math.pow(backoffBase, newAttempts) * 1000; // in ms
            const retry_at = new Date(Date.now() + delay).toISOString();

            await db.run(
                "UPDATE jobs SET state = 'failed', attempts = ?, updated_at = ?, retry_at = ?, output = ? WHERE id = ?",
                newAttempts, now, retry_at, output, id
            );
            console.log(`Job ${id} will be retried at ${retry_at}`);
        }
    } else {
         await db.run(
            "UPDATE jobs SET state = ?, updated_at = ?, output = ? WHERE id = ?",
            state, now, output, id
        );
    }
    await db.close();
}

export async function moveJobToDlq(job: Job) {
    const db = await openDb();
    try {
        await db.run('BEGIN TRANSACTION');
        // Insert into DLQ
        await db.run(
            'INSERT INTO dlq (id, command, state, attempts, max_retries, created_at, updated_at, output) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            job.id,
            job.command,
            'dead',
            job.attempts,
            job.max_retries,
            job.created_at,
            new Date().toISOString(),
            job.output
        );
        // Delete from main jobs table
        await db.run('DELETE FROM jobs WHERE id = ?', job.id);
        await db.run('COMMIT');
        console.log(`Job ${job.id} moved to Dead Letter Queue.`);
    } catch (error) {
        await db.run('ROLLBACK');
        console.error(`Failed to move job ${job.id} to DLQ:`, error);
    } finally {
        await db.close();
    }
}

export async function getJobs(state: string): Promise<Job[]> {
    const db = await openDb();
    const jobs = await db.all<Job[]>('SELECT * FROM jobs WHERE state = ?', state);
    await db.close();
    return jobs;
}

export async function getDlqJobs(): Promise<Job[]> {
    const db = await openDb();
    const jobs = await db.all<Job[]>('SELECT * FROM dlq');
    await db.close();
    return jobs;
}

export async function retryDlqJob(jobId: string): Promise<void> {
    const db = await openDb();
    try {
        await db.run('BEGIN TRANSACTION');
        const job = await db.get<Job>('SELECT * FROM dlq WHERE id = ?', jobId);

        if (job) {
            await db.run(
                'INSERT INTO jobs (id, command, state, attempts, max_retries, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
                job.id,
                job.command,
                'pending',
                0, // Reset attempts
                job.max_retries,
                job.created_at,
                new Date().toISOString()
            );
            await db.run('DELETE FROM dlq WHERE id = ?', jobId);
            console.log(`Job ${jobId} has been re-enqueued from the DLQ.`);
        } else {
            console.error(`Job with ID ${jobId} not found in the DLQ.`);
        }
        await db.run('COMMIT');
    } catch (error) {
        await db.run('ROLLBACK');
        console.error(`Failed to retry job ${jobId} from DLQ:`, error);
    } finally {
        await db.close();
    }
}
