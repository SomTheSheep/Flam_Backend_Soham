import { fork, ChildProcess } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workerScript = path.resolve(__dirname, 'worker-process.js');
let workers = [];
export async function startWorkers(count) {
    for (let i = 0; i < count; i++) {
        const worker = fork(workerScript);
        workers.push(worker);
    }
}
export async function stopWorkers() {
    for (const worker of workers) {
        worker.kill();
    }
    workers = [];
}
//# sourceMappingURL=worker.js.map