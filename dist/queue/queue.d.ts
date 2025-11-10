import type { Job, JobState } from '../models/job.js';
export declare function enqueueJob(job: Partial<Job>): Promise<string>;
export declare function getNextJob(): Promise<Job | undefined>;
export declare function updateJobState(id: string, state: JobState, output?: string): Promise<void>;
export declare function moveJobToDlq(job: Job): Promise<void>;
export declare function getJobs(state: string): Promise<Job[]>;
export declare function getDlqJobs(): Promise<Job[]>;
export declare function retryDlqJob(jobId: string): Promise<void>;
//# sourceMappingURL=queue.d.ts.map