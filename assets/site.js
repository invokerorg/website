// Public contact address. Briefs post to /api/enquiry; email and copy are the fallback.
const CONTACT_EMAIL = 'hi@invokertech.com';

const form = document.querySelector('[data-brief]');
if (form) {
  const out = document.querySelector('#brief-output');
  const status = document.querySelector('#brief-status');
  const send = document.querySelector('#send');
  const submit = form.querySelector('[type="submit"]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const lines = [form.dataset.brief];
    for (const [k, v] of f.entries()) {
      if (k === 'website') continue;
      const label = form.querySelector(`[name="${k}"]`)?.closest('label')?.firstChild?.textContent?.trim() || k;
      if (String(v).trim()) lines.push(`${label}: ${String(v).trim()}`);
    }
    out.value = lines.join('\n');
    document.querySelector('#brief-result').hidden = false;
    send.hidden = true;
    submit.disabled = true;
    status.textContent = 'Sending your brief…';
    try {
      const response = await fetch('/api/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: form.dataset.brief, name: f.get('name'), contact: f.get('contact'),
          organization: f.get('organization'), website: f.get('website'), brief: out.value
        })
      });
      if (!response.ok) throw new Error('not accepted');
      status.textContent = 'Thank you. We have received your brief. You can keep the copy above.';
      const copy = out.value;
      form.reset();
      out.value = copy; // the copy sits inside the form, so reset clears it
    } catch {
      status.textContent = `We could not send your brief. Please copy it or email it to ${CONTACT_EMAIL}.`;
      send.hidden = false;
      send.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(form.dataset.brief)}&body=${encodeURIComponent(out.value)}`;
    } finally {
      submit.disabled = false;
    }
    status.scrollIntoView({ block: 'nearest' });
  });
  document.querySelector('#copy')?.addEventListener('click', async () => {
    out.select();
    try { await navigator.clipboard.writeText(out.value); status.textContent = 'Copied.'; }
    catch { status.textContent = 'The brief is selected. Copy it with your keyboard or browser menu.'; }
  });
}

const salesCheck = document.querySelector('#sales-check');
if (salesCheck) {
  const result = document.querySelector('#check-result');
  const status = document.querySelector('#check-status');
  const formatINR = (value) => new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', maximumFractionDigits: 0
  }).format(value);

  salesCheck.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(salesCheck);
    const enquiries = Number(data.get('enquiries'));
    const orders = Number(data.get('orders'));
    const averageValue = Number(data.get('value'));
    if (orders > enquiries) {
      status.textContent = 'Paid orders cannot be greater than enquiries in this simple check. Please review the figures.';
      result.hidden = false;
      return;
    }
    document.querySelector('#check-rate').textContent = `${((orders / enquiries) * 100).toFixed(1)}%`;
    document.querySelector('#check-open').textContent = new Intl.NumberFormat('en-IN').format(enquiries - orders);
    document.querySelector('#check-value').textContent = formatINR(averageValue);
    status.textContent = 'Snapshot calculated in your browser. The figures have not been sent or saved.';
    result.hidden = false;
  });

  document.querySelector('#copy-check')?.addEventListener('click', async () => {
    const snapshot = [
      'Invoker sales-flow check',
      `Paid orders from enquiries: ${document.querySelector('#check-rate').textContent}`,
      `Enquiries without a recorded paid order: ${document.querySelector('#check-open').textContent}`,
      `Value of one additional paid order at average: ${document.querySelector('#check-value').textContent}`,
      'This is an arithmetic snapshot, not a forecast.'
    ].join('\n');
    try {
      await navigator.clipboard.writeText(snapshot);
      status.textContent = 'Snapshot copied. Paste it into your brief if useful.';
    } catch {
      status.textContent = 'Copy is unavailable in this browser. You can still read the snapshot above.';
    }
  });
}
