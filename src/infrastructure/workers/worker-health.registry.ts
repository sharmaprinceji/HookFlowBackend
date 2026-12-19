
export type WorkerStatus =
    | "STARTING"
    | "RUNNING"
    | "STOPPED"
    | "ERROR";

export interface WorkerHealth {
    name: string;
    status: WorkerStatus;
    startedAt: Date | null;
    lastError: string | null;
    lastErrorAt: Date | null;
    updatedAt: Date;
}

const WORKER_NAMES = [
    "outboxPublisher",
    "eventConsumer",
    "deliveryWorker",
    "deliveryRetryDispatcher",
] as const;

export type WorkerName = (typeof WORKER_NAMES)[number];

export class WorkerHealthRegistry {
    private readonly workers = new Map<WorkerName, WorkerHealth>();

    constructor() {
        for (const name of WORKER_NAMES) {
            this.workers.set(name, {
                name,
                status: "STOPPED",
                startedAt: null,
                lastError: null,
                lastErrorAt: null,
                updatedAt: new Date(),
            });
        }
    }

    markStarting(name: WorkerName): void {
        const worker = this.getWorker(name);

        worker.status = "STARTING";
        worker.updatedAt = new Date();
    }

    markRunning(name: WorkerName): void {
        const worker = this.getWorker(name);

        worker.status = "RUNNING";
        worker.startedAt = new Date();
        worker.updatedAt = new Date();
        worker.lastError = null;
        worker.lastErrorAt = null;
    }

    markStopped(name: WorkerName): void {
        const worker = this.getWorker(name);

        worker.status = "STOPPED";
        worker.startedAt = null;
        worker.updatedAt = new Date();
    }

    markError(name: WorkerName, error: unknown): void {
        const worker = this.getWorker(name);

        worker.status = "ERROR";
        worker.lastError =
            error instanceof Error
                ? error.message
                : String(error);
        worker.lastErrorAt = new Date();
        worker.updatedAt = new Date();
    }

    getSnapshot(): WorkerHealth[] {
        return Array.from(this.workers.values()).map(
            (worker) => ({ ...worker }),
        );
    }

    private getWorker(name: WorkerName): WorkerHealth {
        const worker = this.workers.get(name);

        if (!worker) {
            throw new Error(`Worker not registered: ${name}`);
        }

        return worker;
    }
}

export const workerHealthRegistry = new WorkerHealthRegistry();
