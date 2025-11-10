# QueueCTL - A CLI-Based Background Job Queue System

Link to demo https://drive.google.com/file/d/15EBPkxOku1vJHSi1qI7D3_W5oU2ngAa8/view?usp=drive_link

`queuectl` is a minimal, production-grade background job queue system built with Node.js, TypeScript, and SQLite. It allows you to enqueue shell commands as jobs, process them in the background with multiple workers, and handle failures gracefully with an automatic retry mechanism and a Dead Letter Queue (DLQ).

## 1. Setup Instructions

To get `queuectl` running on your local machine, follow these steps.

### Prerequisites

*   [Node.js](https://nodejs.org/) (v16 or later)
*   [npm](https://www.npmjs.com/) (comes with Node.js)

### Installation

1.  **Clone the Repository**
    ```bash
    git clone https://github.com/SomTheSheep/Flam_Backend_Soham
    cd Flam_Backend_Soham
    ```

2.  **Install Dependencies**
    ```bash
    npm install
    ```

3.  **Build the Project**
    This command compiles the TypeScript source code into JavaScript in the `dist` directory.
    ```bash
    npm run build
    ```

4.  **Link the CLI**
    This makes the `queuectl` command available globally on your system.
    ```bash
    npm link
    ```

After these steps, `queuectl` is ready to use from any terminal window.

## 2. Usage Examples

All operations are accessible through the `queuectl` command.

**Note for PowerShell Users:** PowerShell has issues with inline JSON. It's recommended to use the standard **Command Prompt (`cmd.exe`)** or **Git Bash** for the `enqueue` command.

### General Help

```bash
queuectl --help
```

### Enqueue a Job

Add a new job to the queue. The `command` will be executed by a worker.

```bash
# This job will succeed
queuectl enqueue "{\"command\":\"echo Hello World\"}"

# This job will fail
queuectl enqueue "{\"command\":\"a-bad-command\"}"
```
**Output:**
```
Job enqueued with ID: job-1762758000000-abcdefg
```

### Start Workers

Start one or more background workers to process jobs.

```bash
# Start a single worker
queuectl worker start

# Start three workers in parallel
queuectl worker start --count 3
```
**Output:**
```
Starting 3 worker(s)...
Worker process 12345 started. Polling for jobs...
Worker process 12346 started. Polling for jobs...
Worker process 12347 started. Polling for jobs...
```

### Check System Status

Get a summary of job states.

```bash
queuectl status
```
**Output:**
```
Job Status:
  Pending: 0
  Processing: 1
  Completed: 5
  Failed: 1
  Dead Letter Queue: 0
```

### List Jobs

List jobs by their state (`pending`, `completed`, `failed`).

```bash
queuectl list --state completed
```
**Output:**
```json
[
  {
    "id": "job-1762758000000-abcdefg",
    "command": "echo Hello World",
    "state": "completed",
    "attempts": 0,
    "max_retries": 3,
    "created_at": "2025-11-10T06:00:00.000Z",
    "updated_at": "2025-11-10T06:00:01.000Z",
    "output": "Hello World\n"
  }
]
```

### Manage the Dead Letter Queue (DLQ)

View or retry jobs that have permanently failed.

```bash
# List all jobs in the DLQ
queuectl dlq list

# Retry a specific job from the DLQ
queuectl dlq retry <job-id>
```

### Manage Configuration

Configure system parameters like retry policy.

```bash
# Set the max number of retries for a job
queuectl config set max-retries 5

# Check the current value
queuectl config get max-retries
```
**Output:**
```
max-retries = 5
```

## 3. Architecture Overview

### Job Lifecycle

A job progresses through a series of states:
1.  **`pending`**: The initial state after a job is enqueued. It is waiting to be picked up.
2.  **`processing`**: A worker has locked the job and is executing its command.
3.  **`completed`**: The command executed successfully (exit code 0).
4.  **`failed`**: The command failed. The job will be retried after a delay.
5.  **`dead`**: The job has failed `max_retries` times and has been moved to the Dead Letter Queue (DLQ).

### Data Persistence

*   **Storage**: The system uses **SQLite** for persistent storage. All jobs, configuration, and DLQ entries are stored in a single `queue.db` file in the project root.
*   **Robustness**: Using a database like SQLite (instead of a simple JSON file) provides transactional integrity, which is crucial for preventing race conditions in a multi-worker environment.

### Worker Logic

*   **Polling**: Workers poll the database at a set interval (e.g., every 2 seconds) to look for available jobs.
*   **Job Selection**: A worker queries for jobs that are either `pending` or `failed` and whose `retry_at` timestamp is in the past.
*   **Concurrency & Locking**: To prevent multiple workers from processing the same job, a worker locks a job by wrapping the `SELECT` and `UPDATE` statements in a **database transaction**. This ensures that finding and marking a job as `processing` is an atomic operation.
*   **Retry & Backoff**: When a job fails, the system automatically schedules a retry using an **exponential backoff** algorithm. The delay is calculated as `delay = (backoff_base ^ attempts)` seconds.
*   **Graceful Shutdown**: Workers can be stopped gracefully with `Ctrl+C`. They will finish their current job before exiting.

## 4. Assumptions & Trade-offs

*   **Storage Choice**: **SQLite** was chosen over a plain JSON file for its superior concurrency control and querying capabilities. While slightly more complex, it prevents data corruption and race conditions when multiple workers are active.
*   **Worker Polling**: The workers use a simple polling mechanism. This is easy to implement but may introduce a slight delay before a job is processed. A more advanced system might use a push-based notification system (like Redis Pub/Sub) for instant job pickup, at the cost of higher complexity.
*   **Security**: The system executes shell commands directly via `child_process.exec`. This assumes that all enqueued commands are from a trusted source. In a multi-tenant or public-facing environment, commands should be run in a sandboxed environment to prevent security risks.
*   **Scalability**: The current architecture is designed for a single machine. For a distributed system, a centralized database server (like PostgreSQL or MySQL) and a more sophisticated service discovery mechanism would be required.

## 5. Testing Instructions

Follow these steps to verify the core functionality of the system. It's best to run these in **Command Prompt (`cmd.exe`)** or **Git Bash**.

1.  **Start Fresh**
    Delete the `queue.db` file in the project root to ensure a clean state.

2.  **Configure a Fast Retry Policy**
    Set the max retries to a low number for quick testing.
    ```bash
    queuectl config set max-retries 2
    ```

3.  **Enqueue a Good and a Bad Job**
    ```bash
    queuectl enqueue "{\"command\":\"echo This job will succeed\"}"
    queuectl enqueue "{\"command\":\"this-is-an-invalid-command\"}"
    ```

4.  **Start a Worker**
    In one terminal, start a worker process. You will see its live output here.
    ```bash
    queuectl worker start
    ```
    Observe as it completes the first job and fails the second, scheduling a retry.

5.  **Monitor the System (in a new terminal)**
    While the worker runs, open a **second terminal** and use these commands to see the system state change in real-time.
    ```bash
    # Check the status every few seconds
    queuectl status

    # After a moment, the successful job will appear here
    queuectl list --state completed

    # After the retries are exhausted (approx. 10 seconds), the failed job will be in the DLQ
    queuectl dlq list
    ```

6.  **Test DLQ Retry**
    Copy the ID of the job from the `dlq list` output and retry it.
    ```bash
    queuectl dlq retry <job-id-from-dlq>
    ```
    You will see the worker in the first terminal immediately pick up and fail the job again.

7.  **Stop the Worker**
    Go back to the first terminal and press `Ctrl+C` to stop the worker gracefully.