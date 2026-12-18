// Builds the HTML someone pastes into their site. Pure, so it's tested in Node too.

export const FIELDS = {
  name: { label: 'Name', html: (id) => `<input id="${id}" name="name" autocomplete="name" required>` },
  email: { label: 'Email', html: (id) => `<input id="${id}" type="email" name="email" autocomplete="email" required>` },
  phone: { label: 'Phone', html: (id) => `<input id="${id}" type="tel" name="phone" autocomplete="tel">` },
  company: { label: 'Company', html: (id) => `<input id="${id}" name="company" autocomplete="organization">` },
  message: { label: 'Message', html: (id) => `<textarea id="${id}" name="message" rows="5" required></textarea>` },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * @param {{ endpoint: string, fields: string[], button?: string, stay?: boolean, subject?: string }} o
 * @returns {string} HTML to paste
 */
export function buildSnippet(o) {
  const endpoint = o.endpoint?.trim() || 'https://YOUR-MAILSLOT-ADDRESS/api/submit';
  const rows = o.fields.filter((f) => FIELDS[f]).map((f) => {
    const id = `ms-${f}`;
    return `  <p>\n    <label for="${id}">${FIELDS[f].label}</label>\n    ${FIELDS[f].html(id)}\n  </p>`;
  });
  const lines = [
    `<form action="${esc(endpoint)}" method="POST" class="mailslot">`,
    ...rows,
    ...(o.subject ? [`  <input type="hidden" name="_subject" value="${esc(o.subject)}">`] : []),
    '  <!-- Leave this field empty. People never see it; spam bots fill it in. -->',
    '  <input name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-10000px">',
    `  <button type="submit">${esc(o.button || 'Send')}</button>`,
  ];
  if (o.stay) lines.push('  <p class="mailslot-status" role="status"></p>');
  lines.push('</form>');
  if (o.stay) {
    lines.push(`<script>
(function (form) {
  var opened = Date.now();
  var status = form.querySelector('.mailslot-status');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = new URLSearchParams(new FormData(form));
    data.set('_elapsed', String((Date.now() - opened) / 1000));
    status.textContent = 'Sending…';
    fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (r) { status.textContent = r.message; if (r.ok) form.reset(); })
      .catch(function () { status.textContent = 'Your message couldn\\'t be sent. Please check your connection and try again.'; });
  });
})(document.currentScript.previousElementSibling);
</script>`);
  }
  return lines.join('\n') + '\n';
}
