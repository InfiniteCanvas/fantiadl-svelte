import { DownloadManager } from './downloads/manager';

let _manager: DownloadManager | null = null;

export async function getDownloadManager(): Promise<DownloadManager> {
	if (!_manager) {
		_manager = new DownloadManager();
		await _manager.init();
	}
	return _manager;
}
