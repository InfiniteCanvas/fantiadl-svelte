<script lang="ts">
	import type { DownloadJob } from '$lib/api';
	import { api } from '$lib/api';
	import { addToast } from '$lib/stores.svelte';

	let { job }: { job: DownloadJob } = $props();

	let cancelling = $state(false);

	const statusColors: Record<string, string> = {
		pending: 'bg-yellow-600',
		running: 'bg-blue-600',
		completed: 'bg-green-600',
		failed: 'bg-red-600',
		cancelled: 'bg-gray-600'
	};

	const statusLabels: Record<string, string> = {
		pending: 'Pending',
		running: 'Running',
		completed: 'Completed',
		failed: 'Failed',
		cancelled: 'Cancelled'
	};

	async function cancel() {
		cancelling = true;
		try {
			await api.downloads.cancel(job.id);
			addToast('Job cancelled', 'info');
		} catch (e: any) {
			addToast(e.message, 'error');
		} finally {
			cancelling = false;
		}
	}

	let progressPercent = $derived(
		job.totalFiles > 0 ? Math.round((job.completedFiles / job.totalFiles) * 100) : 0
	);
</script>

<div class="bg-gray-800 rounded-lg border border-gray-700 p-4">
	<div class="flex items-center justify-between mb-2">
		<div class="flex items-center space-x-3">
			<span class="text-xs px-2 py-0.5 rounded {statusColors[job.status] || 'bg-gray-600'} text-white uppercase">
				{statusLabels[job.status] || job.status}
			</span>
			<span class="text-white text-sm font-medium">
				{job.type === 'fanclub' ? 'Fanclub' : 'Post'} #{job.targetId}
			</span>
		</div>
		{#if job.status === 'running' || job.status === 'pending'}
			<button
				onclick={cancel}
				disabled={cancelling}
				class="text-gray-400 hover:text-red-400 text-sm disabled:opacity-50"
			>
				{cancelling ? 'Cancelling...' : 'Cancel'}
			</button>
		{/if}
	</div>

	{#if job.status === 'running' || job.status === 'completed'}
		<div class="mt-2">
			<div class="flex justify-between text-xs text-gray-400 mb-1">
				<span>{job.completedFiles} / {job.totalFiles} files</span>
				<span>{progressPercent}%</span>
			</div>
			<div class="w-full bg-gray-700 rounded-full h-2">
				<div
					class="h-2 rounded-full transition-all duration-300 {job.status === 'completed' ? 'bg-green-500' : 'bg-blue-500'}"
					style="width: {progressPercent}%"
				></div>
			</div>
			{#if job.failedFiles > 0}
				<p class="text-red-400 text-xs mt-1">{job.failedFiles} file(s) failed</p>
			{/if}
		</div>
	{/if}

	{#if job.error}
		<p class="text-red-400 text-xs mt-2">{job.error}</p>
	{/if}

	<div class="text-gray-500 text-xs mt-2">
		Started: {new Date(job.createdAt).toLocaleString()}
	</div>
</div>
