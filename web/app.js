// A deliberately small vanilla frontend for the Nobat API.
// No build step, no framework: open it through `npm run web`.

const params = new URLSearchParams(location.search);
const API_BASE = (params.get('api') ?? 'http://localhost:3000/api').replace(
  /\/$/,
  '',
);

const STORAGE = {
  access: 'nobat.access',
  refresh: 'nobat.refresh',
  user: 'nobat.user',
};

const BOOKING_STATUS = {
  CONFIRMED: { label: 'تأیید شده', className: 'confirmed' },
  CANCELLED: { label: 'لغو شده', className: 'cancelled' },
  COMPLETED: { label: 'انجام شده', className: 'completed' },
};

const state = {
  access: localStorage.getItem(STORAGE.access),
  refresh: localStorage.getItem(STORAGE.refresh),
  user: JSON.parse(localStorage.getItem(STORAGE.user) ?? 'null'),
  providers: [],
  selected: null,
  slots: [],
  selectedSlot: null,
  mode: 'login',
};

const $ = (selector) => document.querySelector(selector);

const els = {
  authView: $('#auth-view'),
  appView: $('#app-view'),
  authForm: $('#auth-form'),
  authSubmit: $('#auth-submit'),
  nameField: $('#name-field'),
  account: $('#account'),
  who: $('#who'),
  providers: $('#providers'),
  providersCount: $('#providers-count'),
  slotsPanel: $('#slots-panel'),
  bookings: $('#bookings'),
  toast: $('#toast'),
};

const DAY_MS = 24 * 60 * 60 * 1000;

const timeFormat = new Intl.DateTimeFormat('fa-IR', {
  timeZone: 'Asia/Tehran',
  hour: '2-digit',
  minute: '2-digit',
});

const dateTimeFormat = new Intl.DateTimeFormat('fa-IR', {
  timeZone: 'Asia/Tehran',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
});

const dayFormat = new Intl.DateTimeFormat('fa-IR', {
  timeZone: 'Asia/Tehran',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const numberFormat = new Intl.NumberFormat('fa-IR');

function esc(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[char],
  );
}

function isoDate(offsetDays) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(
    new Date(Date.now() + offsetDays * DAY_MS),
  );
}

function errorMessage(payload, status) {
  if (status === 401) {
    return 'نشست تمام شد؛ دوباره وارد شو.';
  }

  if (status === 409) {
    return 'این ساعت همین حالا رزرو شد. ساعت دیگری انتخاب کن.';
  }

  const message = payload?.message;

  if (Array.isArray(message)) {
    return message.join('، ');
  }

  if (typeof message === 'string' && message) {
    return message;
  }

  return 'خطایی رخ داد. دوباره تلاش کن.';
}

function setSession(body) {
  state.access = body.accessToken;
  state.refresh = body.refreshToken;
  state.user = body.user;

  localStorage.setItem(STORAGE.access, state.access);
  localStorage.setItem(STORAGE.refresh, state.refresh);
  localStorage.setItem(STORAGE.user, JSON.stringify(state.user));
}

function clearSession() {
  state.access = null;
  state.refresh = null;
  state.user = null;
  localStorage.removeItem(STORAGE.access);
  localStorage.removeItem(STORAGE.refresh);
  localStorage.removeItem(STORAGE.user);
}

async function tryRefresh() {
  if (!state.refresh) {
    return false;
  }

  try {
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: state.refresh }),
    });

    if (!response.ok) {
      return false;
    }

    setSession(await response.json());
    return true;
  } catch {
    return false;
  }
}

async function api(path, options = {}) {
  const { method = 'GET', body, auth = true, retry = true } = options;
  const headers = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth && state.access) {
    headers.Authorization = `Bearer ${state.access}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.status === 401 && auth && retry) {
    const refreshed = await tryRefresh();

    if (refreshed) {
      return api(path, { ...options, retry: false });
    }
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(errorMessage(payload, response.status));
  }

  return response.status === 204 ? null : response.json();
}

let toastTimer;

function toast(message, isError = false) {
  els.toast.textContent = message;
  els.toast.classList.toggle('is-error', isError);
  els.toast.hidden = false;

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 4200);
}

function showAuth() {
  els.authView.hidden = false;
  els.appView.hidden = true;
  els.account.hidden = true;
}

function showApp() {
  els.authView.hidden = true;
  els.appView.hidden = false;
  els.account.hidden = false;
  els.who.textContent = state.user?.fullName ?? '';
}

function setMode(mode) {
  state.mode = mode;

  document.querySelectorAll('.tab').forEach((tab) => {
    tab.classList.toggle('is-active', tab.dataset.mode === mode);
  });

  els.nameField.hidden = mode !== 'register';
  els.nameField.querySelector('input').required = mode === 'register';
  els.authSubmit.textContent = mode === 'login' ? 'ورود' : 'ساخت حساب';
  els.authForm.password.autocomplete =
    mode === 'login' ? 'current-password' : 'new-password';
}

async function loadProviders() {
  els.providers.innerHTML = '<p class="empty">در حال گرفتن فهرست…</p>';

  try {
    const providers = await api('/providers');
    state.providers = providers;
    els.providersCount.textContent = `ارائه‌دهنده: ${numberFormat.format(providers.length)}`;

    if (!providers.length) {
      els.providers.innerHTML =
        '<p class="empty">هنوز ارائه‌دهنده‌ای ثبت نشده است.</p>';
      return;
    }

    els.providers.innerHTML = providers
      .map(
        (provider) => `
          <article class="provider">
            <div class="provider-head">
              <span class="provider-title" dir="auto">${esc(provider.title)}</span>
              <span class="provider-meta" dir="auto">${esc(provider.address ?? '')}</span>
            </div>
            ${
              provider.bio
                ? `<p class="provider-bio" dir="auto">${esc(provider.bio)}</p>`
                : ''
            }
            <div class="services">
              ${provider.services
                .map(
                  (service) => `
                    <button
                      class="service"
                      type="button"
                      dir="auto"
                      data-provider="${esc(provider.id)}"
                      data-service="${esc(service.id)}"
                    >
                      ${esc(service.title)}
                      <span class="provider-meta">· ${numberFormat.format(service.durationMin)} دقیقه</span>
                    </button>
                  `,
                )
                .join('')}
            </div>
          </article>
        `,
      )
      .join('');
  } catch (error) {
    els.providersCount.textContent = '';
    els.providers.innerHTML = `<p class="empty">${esc(error.message)}</p>`;
  }
}

function renderSlotPanel() {
  const { provider, service } = state.selected;
  state.selectedSlot = null;

  els.slotsPanel.classList.remove('muted');
  els.slotsPanel.innerHTML = `
    <div class="picker-head">
      <span class="picker-title" dir="auto">${esc(service.title)}</span>
      <span class="picker-price">${numberFormat.format(service.priceToman)} تومان</span>
    </div>
    <div class="provider-meta" dir="auto">${esc(provider.title)}</div>

    <label class="date-label">
      روز
      <select id="slot-date">
        ${Array.from({ length: 14 }, (_, offset) => {
          const value = isoDate(offset);
          const label = dayFormat.format(
            new Date(Date.now() + offset * DAY_MS),
          );
          return `<option value="${value}" ${offset === 1 ? 'selected' : ''}>${label}</option>`;
        }).join('')}
      </select>
    </label>

    <div id="slot-area">
      <p class="empty">در حال گرفتن ساعت‌ها…</p>
    </div>

    <button class="primary book" id="book-btn" type="button" disabled>
      ثبت نوبت
    </button>
  `;

  $('#slot-date').addEventListener('change', () => {
    fetchSlots();
  });

  $('#book-btn').addEventListener('click', bookSelectedSlot);
}

async function fetchSlots() {
  const area = $('#slot-area');
  const bookButton = $('#book-btn');

  if (!area || !state.selected) {
    return;
  }

  state.selectedSlot = null;

  if (bookButton) {
    bookButton.disabled = true;
  }

  area.innerHTML = '<p class="empty">در حال گرفتن ساعت‌ها…</p>';

  const { provider, service } = state.selected;
  const date = $('#slot-date').value;

  try {
    const data = await api(
      `/providers/${provider.id}/slots?serviceId=${service.id}&date=${date}`,
    );

    if (!data.slots.length) {
      area.innerHTML =
        '<p class="empty">برای این روز ساعت خالی نیست. روز دیگری را امتحان کن.</p>';
      return;
    }

    state.slots = data.slots;

    area.innerHTML = `
      <div class="slot-grid">
        ${data.slots
          .map(
            (slot, index) => `
              <button class="slot" type="button" data-index="${index}">
                ${timeFormat.format(new Date(slot.startsAt))}
              </button>
            `,
          )
          .join('')}
      </div>
    `;
  } catch (error) {
    area.innerHTML = `<p class="empty">${esc(error.message)}</p>`;
  }
}

async function bookSelectedSlot() {
  if (!state.selected || !state.selectedSlot) {
    return;
  }

  const button = $('#book-btn');
  button.disabled = true;
  button.textContent = 'در حال ثبت…';

  try {
    await api('/bookings', {
      method: 'POST',
      body: {
        serviceId: state.selected.service.id,
        startsAt: state.selectedSlot.startsAt,
      },
    });

    toast('نوبت ثبت شد.');
    await Promise.all([fetchSlots(), loadBookings()]);
  } catch (error) {
    toast(error.message, true);
  } finally {
    if (button) {
      button.textContent = 'ثبت نوبت';
      button.disabled = !state.selectedSlot;
    }
  }
}

async function cancelBooking(id) {
  if (!window.confirm('این نوبت لغو شود؟')) {
    return;
  }

  try {
    await api(`/bookings/${id}`, { method: 'DELETE' });
    toast('نوبت لغو شد.');
    await Promise.all([loadBookings(), fetchSlots()]);
  } catch (error) {
    toast(error.message, true);
  }
}

function canCancel(booking) {
  // Mirrors the API default (CANCELLATION_WINDOW_HOURS=2); the server is still
  // the authority and returns a clear message if the window has passed.
  const twoHours = 2 * 60 * 60 * 1000;
  return (
    booking.status === 'CONFIRMED' &&
    new Date(booking.startsAt).getTime() - Date.now() >= twoHours
  );
}

async function loadBookings() {
  els.bookings.innerHTML = '<p class="empty">در حال گرفتن نوبت‌ها…</p>';

  try {
    const data = await api('/bookings/me?limit=20');

    if (!data.items.length) {
      els.bookings.innerHTML =
        '<p class="empty">هنوز نوبتی نداری. یکی از ساعت‌های خالی را انتخاب کن.</p>';
      return;
    }

    els.bookings.innerHTML = data.items
      .map((booking) => {
        const status = BOOKING_STATUS[booking.status] ?? {
          label: booking.status,
          className: '',
        };

        return `
          <article class="booking">
            <div>
              <div class="booking-title" dir="auto">${esc(booking.service.title)}</div>
              <div class="booking-meta" dir="auto">
                ${esc(booking.provider.title)} · ${dateTimeFormat.format(new Date(booking.startsAt))}
              </div>
              <span class="badge ${status.className}">${esc(status.label)}</span>
            </div>
            ${
              canCancel(booking)
                ? `<button class="cancel" type="button" data-booking="${esc(booking.id)}">لغو</button>`
                : ''
            }
          </article>
        `;
      })
      .join('');
  } catch (error) {
    els.bookings.innerHTML = `<p class="empty">${esc(error.message)}</p>`;
  }
}

async function submitAuth(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const payload = {
    email: form.email.value.trim(),
    password: form.password.value,
  };

  if (state.mode === 'register') {
    payload.fullName = form.fullName.value.trim();
  }

  els.authSubmit.disabled = true;

  try {
    const body = await api(state.mode === 'login' ? '/auth/login' : '/auth/register', {
      method: 'POST',
      body: payload,
      auth: false,
    });

    setSession(body);
    showApp();
    await Promise.all([loadProviders(), loadBookings()]);
  } catch (error) {
    toast(error.message, true);
  } finally {
    els.authSubmit.disabled = false;
  }
}

async function logout() {
  try {
    if (state.refresh) {
      await api('/auth/logout', {
        method: 'POST',
        body: { refreshToken: state.refresh },
        auth: false,
      });
    }
  } catch {
    // The local session is cleared either way.
  }

  clearSession();
  els.slotsPanel.className = 'panel muted';
  els.slotsPanel.innerHTML = 'یک خدمت را از فهرست انتخاب کن.';
  els.bookings.innerHTML = '';
  els.authForm.reset();
  setMode('login');
  showAuth();
}

async function boot() {
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => setMode(tab.dataset.mode));
  });

  els.authForm.addEventListener('submit', submitAuth);
  $('#logout').addEventListener('click', logout);

  els.providers.addEventListener('click', (event) => {
    const button = event.target.closest('.service');

    if (!button) {
      return;
    }

    const provider = state.providers.find(
      (item) => item.id === button.dataset.provider,
    );
    const service = provider?.services.find(
      (item) => item.id === button.dataset.service,
    );

    if (!provider || !service) {
      return;
    }

    state.selected = { provider, service };

    document.querySelectorAll('.service').forEach((element) => {
      element.classList.toggle(
        'is-active',
        element.dataset.service === service.id,
      );
    });

    renderSlotPanel();
    fetchSlots();
  });

  els.slotsPanel.addEventListener('click', (event) => {
    const button = event.target.closest('.slot');

    if (!button) {
      return;
    }

    const index = Number(button.dataset.index);
    const slot = state.slots?.[index];

    if (!slot) {
      return;
    }

    // Keep the latest slot list on the state for the confirm step.
    state.selectedSlot = slot;

    document.querySelectorAll('.slot').forEach((element) => {
      element.classList.toggle('is-active', element === button);
    });

    $('#book-btn').disabled = false;
  });

  els.bookings.addEventListener('click', (event) => {
    const button = event.target.closest('.cancel');

    if (button) {
      cancelBooking(button.dataset.booking);
    }
  });

  setMode('login');

  if (!state.access) {
    showAuth();
    return;
  }

  try {
    const me = await api('/users/me');
    state.user = me;
    localStorage.setItem(STORAGE.user, JSON.stringify(me));
    showApp();
    await Promise.all([loadProviders(), loadBookings()]);
  } catch {
    clearSession();
    showAuth();
  }
}

boot();
