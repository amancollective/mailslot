import { buildSnippet } from './snippet.js';

const $ = (s) => document.querySelector(s);
const opts = $('#opts');

function render() {
  const fields = [...opts.querySelectorAll('input[name=field]:checked')].map((i) => i.value);
  $('#code').textContent = buildSnippet({ endpoint: $('#endpoint').value, fields, button: $('#button').value, subject: $('#subject').value, stay: $('#stay').checked });
  $('#copied').textContent = $('#endpoint').value ? '' : 'Put your Mailslot address in first, so the form knows where to send.';
}
opts.addEventListener('input', render);
opts.addEventListener('submit', (e) => e.preventDefault());
$('#copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('#code').textContent);
    $('#copied').textContent = 'Copied. Paste it where the form should appear, then send yourself a test.';
  } catch {
    const r = document.createRange(); r.selectNodeContents($('#code'));
    getSelection().removeAllRanges(); getSelection().addRange(r);
    $('#copied').textContent = 'Selected. Press Ctrl+C (⌘C on a Mac) to copy.';
  }
});
render();
