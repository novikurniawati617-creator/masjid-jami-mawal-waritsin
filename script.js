/**
 * Masjid Jami' Ma'wal Waritsin - Wiroyudan, Tingkir, Salatiga, Jawa Tengah
 * Jadwal Sholat Real-Time (Aladhan API - Method 20 Kemenag RI) + Interaksi UI
 */

const SALATIGA_CONFIG = {
  city: 'Salatiga',
  country: 'Indonesia',
  latitude: -7.3515,
  longitude: 110.5175,
  method: 20, // Kementerian Agama RI
  timezonestring: 'Asia/Jakarta'
};

const FALLBACK_TIMINGS = {
  Imsak: '04:02',
  Fajr: '04:12',
  Dhuhr: '11:41',
  Asr: '15:02',
  Maghrib: '17:48',
  Isha: '19:01'
};

const PRAYER_LIST = [
  { key: 'Imsak', label: 'Imsak', arabic: 'الإمساك' },
  { key: 'Fajr', label: 'Subuh', arabic: 'الفجر' },
  { key: 'Dhuhr', label: 'Dzuhur', arabic: 'الظهر' },
  { key: 'Asr', label: 'Ashar', arabic: 'العصر' },
  { key: 'Maghrib', label: 'Maghrib', arabic: 'المغرب' },
  { key: 'Isha', label: 'Isya', arabic: 'العشاء' }
];

let currentTimings = { ...FALLBACK_TIMINGS };
let countdownInterval = null;
let toastTimeout = null;

function cleanTime(rawTime) {
  if (!rawTime) return '--:--';
  return rawTime.split(' ')[0].trim();
}

function getJakartaNow() {
  const now = new Date();
  const jakartaString = now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' });
  return new Date(jakartaString);
}

function showToast(message) {
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMsg');
  if (!toast || !toastMsg) return;

  toastMsg.textContent = message;
  toast.classList.remove('hidden');

  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.add('hidden');
  }, 2800);
}

function openDonationModal() {
  const modal = document.getElementById('donationModal');
  if (modal) modal.classList.remove('hidden');
}

function closeDonationModal() {
  const modal = document.getElementById('donationModal');
  if (modal) modal.classList.add('hidden');
}

window.openDonationModal = openDonationModal;
window.closeDonationModal = closeDonationModal;

function renderPrayerCards(timings, nextKey) {
  const grid = document.getElementById('prayerGrid');
  if (!grid) return;

  grid.innerHTML = PRAYER_LIST.map((item) => {
    const isNext = item.key === nextKey;
    const timeValue = cleanTime(timings[item.key]);

    return `
      <div class="prayer-card rounded-2xl p-5 border border-slate-200/80 bg-sandBg text-center relative ${isNext ? 'prayer-card-active' : ''}">
        <span class="prayer-badge hidden absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-goldAccent text-emeraldDeep text-[10px] font-bold uppercase tracking-wider shadow">
          Berikutnya
        </span>
        <p class="font-arabic text-lg text-goldAccent">${item.arabic}</p>
        <p class="prayer-label text-xs font-bold uppercase tracking-wider text-slate-500 mt-1">${item.label}</p>
        <p class="prayer-time font-mono text-2xl sm:text-3xl font-bold text-emeraldDeep mt-2">${timeValue}</p>
        <span class="text-[11px] opacity-75">WIB</span>
      </div>
    `;
  }).join('');
}

function updatePrayerCountdown() {
  const now = getJakartaNow();
  const obligatories = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

  let nextPrayer = null;
  let nextDateObj = null;

  for (const key of obligatories) {
    const timeStr = cleanTime(currentTimings[key]);
    const [hours, minutes] = timeStr.split(':').map(Number);
    if (isNaN(hours) || isNaN(minutes)) continue;

    const candidate = new Date(now);
    candidate.setHours(hours, minutes, 0, 0);

    if (candidate > now) {
      nextPrayer = PRAYER_LIST.find((p) => p.key === key);
      nextDateObj = candidate;
      break;
    }
  }

  if (!nextPrayer) {
    nextPrayer = PRAYER_LIST.find((p) => p.key === 'Fajr');
    const [hours, minutes] = cleanTime(currentTimings.Fajr).split(':').map(Number);
    nextDateObj = new Date(now);
    nextDateObj.setDate(nextDateObj.getDate() + 1);
    nextDateObj.setHours(hours || 4, minutes || 12, 0, 0);
  }

  const diffMs = Math.max(0, nextDateObj - now);
  const totalSec = Math.floor(diffMs / 1000);
  const hrs = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');

  const nameEl = document.getElementById('nextPrayerName');
  const timerEl = document.getElementById('countdownTimer');
  const labelEl = document.getElementById('nextPrayerTimeLabel');

  if (nameEl) nameEl.textContent = nextPrayer.label;
  if (timerEl) timerEl.textContent = `${hrs} : ${mins} : ${secs}`;
  if (labelEl) labelEl.textContent = `Pukul ${cleanTime(currentTimings[nextPrayer.key])} WIB`;

  const activeCard = document.querySelector('.prayer-card-active .prayer-label');
  if (!activeCard || activeCard.textContent !== nextPrayer.label) {
    renderPrayerCards(currentTimings, nextPrayer.key);
  }
}

function startLiveClock() {
  const clockEl = document.getElementById('liveClock');
  const dateEl = document.getElementById('gregorianDate');

  function tick() {
    const now = getJakartaNow();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');

    if (clockEl) clockEl.textContent = `${h}:${m}:${s}`;
    if (dateEl && dateEl.dataset.apiLoaded !== 'true') {
      dateEl.textContent = now.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    }
    updatePrayerCountdown();
  }

  tick();
  if (countdownInterval) clearInterval(countdownInterval);
  countdownInterval = setInterval(tick, 1000);
}

async function fetchSalatigaPrayerTimes() {
  const statusEl = document.getElementById('apiSyncStatus');
  const gregorianEl = document.getElementById('gregorianDate');
  const hijriEl = document.getElementById('hijriDate');
  const topHijriEl = document.getElementById('topHijriDate');

  const today = getJakartaNow();
  const dd = String(today.getDate()).padStart(2, '0');
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const yyyy = today.getFullYear();
  const dateParam = `${dd}-${mm}-${yyyy}`;

  const apiUrl = `https://api.aladhan.com/v1/timingsByCity/${dateParam}?city=${encodeURIComponent(SALATIGA_CONFIG.city)}&country=${encodeURIComponent(SALATIGA_CONFIG.country)}&method=${SALATIGA_CONFIG.method}&timezonestring=${encodeURIComponent(SALATIGA_CONFIG.timezonestring)}`;

  try {
    const response = await fetch(apiUrl);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const json = await response.json();
    if (json.code === 200 && json.data && json.data.timings) {
      currentTimings = json.data.timings;

      const hijri = json.data.date?.hijri;
      if (hijri) {
        const hijriText = `${hijri.day} ${hijri.month.en} ${hijri.year} H`;
        if (hijriEl) hijriEl.textContent = hijriText;
        if (topHijriEl) topHijriEl.textContent = hijriText;
      }

      if (gregorianEl) {
        gregorianEl.textContent = today.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        });
        gregorianEl.dataset.apiLoaded = 'true';
      }

      if (statusEl) {
        statusEl.textContent = `Tersinkronisasi • api.aladhan.com (${dateParam})`;
      }
    } else {
      throw new Error('Format data API tidak sesuai');
    }
  } catch (error) {
    console.warn('Gagal mengambil jadwal sholat dari Aladhan API, menggunakan jadwal cadangan:', error);
    currentTimings = { ...FALLBACK_TIMINGS };
    if (hijriEl) hijriEl.textContent = 'Kalender Hijriah • Salatiga';
    if (topHijriEl) topHijriEl.textContent = 'Salatiga, Jawa Tengah';
    if (statusEl) {
      statusEl.textContent = 'Mode Offline • Menampilkan jadwal standar Salatiga';
    }
  }

  renderPrayerCards(currentTimings, 'Fajr');
  updatePrayerCountdown();
}

async function copyTextToClipboard(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
    } catch {
      showToast(`Silakan salin manual: ${text}`);
    }
    document.body.removeChild(textarea);
  }
}

function initInteractions() {
  const yearEl = document.getElementById('currentYear');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Mobile Menu Toggle
  const mobileBtn = document.getElementById('mobileMenuBtn');
  const mobileMenu = document.getElementById('mobileMenu');
  const iconOpen = document.getElementById('menuIconOpen');
  const iconClose = document.getElementById('menuIconClose');

  if (mobileBtn && mobileMenu) {
    mobileBtn.addEventListener('click', () => {
      mobileMenu.classList.toggle('hidden');
      iconOpen.classList.toggle('hidden');
      iconClose.classList.toggle('hidden');
    });

    document.querySelectorAll('.mobile-link').forEach((link) => {
      link.addEventListener('click', () => {
        mobileMenu.classList.add('hidden');
        iconOpen.classList.remove('hidden');
        iconClose.classList.add('hidden');
      });
    });
  }

  // Copy Rekening di Section & Modal
  const copyBtn = document.getElementById('copyRekBtn');
  const rekEl = document.getElementById('rekeningNumber');
  const feedbackEl = document.getElementById('copyFeedback');

  if (copyBtn && rekEl) {
    copyBtn.addEventListener('click', async () => {
      const cleanRek = rekEl.textContent.replace(/\s+/g, '');
      await copyTextToClipboard(cleanRek, 'Nomor rekening BSI berhasil disalin!');
      if (feedbackEl) feedbackEl.textContent = 'Nomor rekening berhasil disalin ke clipboard.';
      copyBtn.textContent = 'Tersalin ✓';
      setTimeout(() => {
        copyBtn.textContent = 'Salin No. Rek';
        if (feedbackEl) feedbackEl.textContent = '';
      }, 2500);
    });
  }

  const modalCopyBtn = document.getElementById('modalCopyBtn');
  const modalRekEl = document.getElementById('modalRekNumber');
  if (modalCopyBtn && modalRekEl) {
    modalCopyBtn.addEventListener('click', async () => {
      const cleanRek = modalRekEl.textContent.replace(/\s+/g, '');
      await copyTextToClipboard(cleanRek, 'Nomor rekening BSI berhasil disalin!');
    });
  }

  // Tutup modal saat klik backdrop atau tombol Escape
  const donationModal = document.getElementById('donationModal');
  if (donationModal) {
    donationModal.addEventListener('click', (e) => {
      if (e.target === donationModal) closeDonationModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDonationModal();
  });

  // Filter Galeri
  const filterButtons = document.querySelectorAll('.gallery-filter-btn');
  const galleryItems = document.querySelectorAll('.gallery-item');

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetFilter = btn.dataset.filter;

      filterButtons.forEach((b) => b.classList.remove('active-filter'));
      btn.classList.add('active-filter');

      galleryItems.forEach((item) => {
        if (targetFilter === 'all' || item.classList.contains(targetFilter)) {
          item.classList.remove('hidden');
        } else {
          item.classList.add('hidden');
        }
      });
    });
  });

  // Scroll Reveal Observer
  const revealElements = document.querySelectorAll('.reveal');
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('active');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  revealElements.forEach((el) => observer.observe(el));
}

document.addEventListener('DOMContentLoaded', () => {
  initInteractions();
  renderPrayerCards(currentTimings, 'Fajr');
  startLiveClock();
  fetchSalatigaPrayerTimes();
});