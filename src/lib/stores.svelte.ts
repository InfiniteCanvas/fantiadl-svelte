import { api, type DownloadJob, type UserInfo } from './api';
import { SvelteMap } from 'svelte/reactivity';

export const store = $state({
	currentUser: null as UserInfo | null,
	authenticated: false,
	downloadJobs: new SvelteMap<string, DownloadJob>(),
	toasts: [] as Array<{ id: string; message: string; type: 'success' | 'error' | 'info' }>
});

function addToast(message: string, type: 'success' | 'error' | 'info' = 'info') {
	const id = crypto.randomUUID();
	store.toasts.push({ id, message, type });
	setTimeout(() => {
		store.toasts = store.toasts.filter((t) => t.id !== id);
	}, 5000);
}

function removeToast(id: string) {
	store.toasts = store.toasts.filter((t) => t.id !== id);
}

async function checkAuth() {
	try {
		const res = await api.auth.get();
		store.currentUser = res.user;
		store.authenticated = res.authenticated;
	} catch {
		store.currentUser = null;
		store.authenticated = false;
	}
}

async function loadDownloadJobs() {
	try {
		const res = await api.downloads.list();
		store.downloadJobs.clear();
		for (const job of res.jobs) {
			store.downloadJobs.set(job.id, job);
		}
	} catch {}
}

function updateJobProgress(data: any) {
	const job = data as DownloadJob;
	store.downloadJobs.set(job.id, job);
}

export {
	addToast,
	removeToast,
	checkAuth,
	loadDownloadJobs,
	updateJobProgress
};
