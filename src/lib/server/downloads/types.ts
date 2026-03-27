import { EventEmitter } from 'node:events';

export type JobType = 'fanclub' | 'post';
export type JobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface DownloadJob {
	id: string;
	type: JobType;
	targetId: string;
	status: JobStatus;
	totalFiles: number;
	completedFiles: number;
	failedFiles: number;
	error: string | null;
	createdAt: Date;
	updatedAt: Date;
}

export interface ProgressEvent {
	jobId: string;
	status: JobStatus;
	currentFile: string;
	progress: number;
	totalFiles: number;
	completedFiles: number;
	failedFiles: number;
	message?: string;
}

export class ProgressEmitter extends EventEmitter {
	emit(event: 'progress', data: ProgressEvent): boolean;
	emit(event: string, data: ProgressEvent): boolean {
		return super.emit(event, data);
	}

	on(event: 'progress', listener: (data: ProgressEvent) => void): this;
	on(event: string, listener: (...args: any[]) => void): this {
		return super.on(event, listener);
	}
}
