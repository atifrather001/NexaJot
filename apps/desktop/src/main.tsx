import './index.css';
import { render } from 'solid-js/web';
import { App } from './App';

// Files dropped outside a drop zone (the note body, the attachments box) would make the
// webview navigate to the file. Drop zones handle the event before it bubbles up here.
const isFileDrag = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
window.addEventListener('dragover', (e) => { if (isFileDrag(e)) e.preventDefault(); });
window.addEventListener('drop', (e) => { if (isFileDrag(e)) e.preventDefault(); });

const app = document.getElementById('app')!;
render(() => <App />, app);
