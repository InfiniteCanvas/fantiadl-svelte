<script lang="ts">
	let { value = 0, max = 100, label = '', status = 'running' }: { value?: number; max?: number; label?: string; status?: string } = $props();

	let percent = $derived(max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0);
</script>

<div>
	{#if label}
		<div class="flex justify-between text-sm mb-1">
			<span class="text-gray-300">{label}</span>
			<span class="text-gray-400">{value}/{max} ({percent}%)</span>
		</div>
	{/if}
	<div class="w-full bg-gray-700 rounded-full h-2.5">
		<div
			class="h-2.5 rounded-full transition-all duration-300 {status === 'completed' ? 'bg-green-500' : status === 'failed' ? 'bg-red-500' : 'bg-indigo-500'}"
			style="width: {percent}%"
		></div>
	</div>
</div>
