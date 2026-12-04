import { setupCodingDashboard } from './coding-dashboard.js';

function setupReveals() {
  if (!('IntersectionObserver' in window) ||
      !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('revealed');
      observer.unobserve(entry.target);
    }
  });
  document.querySelectorAll('[data-reveal]').forEach((element) => observer.observe(element));
}

async function fetchJson(url, options, timeoutMs = 8000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function setupContactForm() {
  const form = document.querySelector('.contact-form');
  const status = document.getElementById('form-status');
  const button = document.getElementById('submit-btn');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    const body = new FormData(form);
    button.disabled = true;
    button.textContent = 'Sending…';
    status.dataset.state = 'pending';
    status.textContent = 'Sending your message…';

    try {
      const result = await fetchJson(form.action, { method: 'POST', body });
      if (!result.success) throw new Error('Submission failed');
      form.reset();
      status.dataset.state = 'success';
      status.textContent = 'Message sent. Thanks for reaching out.';
    } catch {
      status.dataset.state = 'error';
      status.textContent = 'Your message could not be sent. Please try again or email me directly.';
    } finally {
      button.disabled = false;
      button.textContent = 'Send message';
    }
  });
}

setupReveals();
setupContactForm();
setupCodingDashboard(fetchJson);
