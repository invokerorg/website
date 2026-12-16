// Public contact address. Briefs post to /api/enquiry; email and copy are the fallback.
const CONTACT_EMAIL = 'hi@invokertech.com';

// Remember which link or campaign opened this visit, for this tab only. No cookies, no third parties.
const source = (() => {
  const query = new URLSearchParams(location.search);
  const found = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'ref']
    .map((key) => [key.replace('utm_', ''), (query.get(key) || '').replace(/[^\w .-]/g, '').slice(0, 40)])
    .filter(([, value]) => value).map(([key, value]) => `${key}=${value}`).join(' ');
  try {
    if (found) sessionStorage.setItem('source', found);
    return sessionStorage.getItem('source') || '';
  } catch { return found; }
})();

const form = document.querySelector('[data-brief]');
if (form) {
  const out = document.querySelector('#brief-output');
  const status = document.querySelector('#brief-status');
  const send = document.querySelector('#send');
  const next = document.querySelector('#next');
  const back = document.querySelector('#back');
  const steps = [...form.querySelectorAll('.step')];
  const bars = [...form.querySelectorAll('.progress i')];
  let current = 0;

  const show = (index, focus = true) => {
    current = index;
    steps.forEach((step, n) => { step.hidden = n !== index; });
    bars.forEach((bar, n) => bar.classList.toggle('on', n <= index));
    const last = index === steps.length - 1;
    document.querySelector('#step-count').textContent = `Step ${index + 1} of ${steps.length}`;
    document.querySelector('#privacy-note').hidden = !last;
    back.hidden = index === 0;
    next.textContent = last ? (form.dataset.button || 'Send my brief') : 'Continue';
    if (focus) {
      steps[index].querySelector('h2, h3').focus({ preventScroll: true });
      form.scrollIntoView({ block: 'start' });
    }
  };

  // Only the visible step is checked, so a hidden required field cannot block the form silently.
  form.noValidate = true;
  const valid = () => [...steps[current].querySelectorAll('input, textarea')].every((field) => field.reportValidity());

  const brief = () => {
    const lines = [form.dataset.brief];
    for (const block of form.querySelectorAll('.step > label, .step > fieldset')) {
      const pills = block.matches('fieldset');
      const label = (pills ? block.querySelector('legend').textContent : block.firstChild.textContent).trim();
      const value = pills
        ? [...block.querySelectorAll('input:checked')].map((input) => input.value).join(', ')
        : block.querySelector('input, textarea').value.trim();
      if (value) lines.push(`${label}${label.endsWith('?') ? '' : ':'} ${value}`);
    }
    return lines.join('\n');
  };

  back.addEventListener('click', () => show(current - 1));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!valid()) return;
    if (current < steps.length - 1) { show(current + 1); return; }
    const f = new FormData(form);
    out.value = brief();
    next.disabled = back.disabled = true;
    send.hidden = true;
    status.textContent = form.dataset.sending || 'Sending your brief…';
    let sent = false;
    try {
      const response = await fetch('/api/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: form.dataset.brief, name: f.get('name'), contact: f.get('contact'),
          organization: f.get('organization'), website: f.get('website'), brief: out.value, source
        })
      });
      sent = response.ok;
    } catch { /* handled below */ }
    next.disabled = back.disabled = false;
    document.querySelector('#brief-result').hidden = false;
    if (sent) {
      steps[current].hidden = true;
      form.querySelector('.progress').hidden = true;
      form.querySelector('.step-actions').hidden = true;
      document.querySelector('#privacy-note').hidden = true;
      status.textContent = form.dataset.thanks || 'Thank you. We have received your brief. You can keep the copy above.';
      form.scrollIntoView({ block: 'start' });
    } else {
      status.textContent = `We could not send this. Please try again, or email ${CONTACT_EMAIL}.`;
      send.hidden = false;
      send.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(form.dataset.brief)}&body=${encodeURIComponent(out.value)}`;
    }
  });
  document.querySelector('#copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(out.value); status.textContent = 'Copied.'; }
    catch { out.select(); status.textContent = 'The brief is selected. Copy it with your keyboard or browser menu.'; }
  });
  show(0, false);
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
