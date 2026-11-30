// Account settings: preferences, password change, demo controls.
import { pageHeader, sectionCard, statusBadge, banner, metaRow } from '../../components/ui.js';
import { toggleField, inputField, applyFieldErrors } from '../../components/forms.js';
import { showToast, toastError } from '../../components/toast.js';
import { confirmDialog } from '../../components/modal.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { PHOTOS, ROLE_LABELS, ROLE_HOME } from '../../config/constants.js';
import { getPreferences, savePreferences, changePassword, getUser } from '../../services/userService.js';
import { resetDemoData } from '../../services/db.js';
import { logout } from '../../services/authService.js';

export async function render({ user }) {
  const profile = await getUser(user.id);
  const prefs = getPreferences(user.id);
  return `
  ${pageHeader({
    eyebrow: 'Account',
    title: 'Settings',
    subtitle: 'Control your notifications, password and demo data. Business details live on your profile page.',
    photo: PHOTOS.page.orchard,
    actionsHtml: `<a class="btn btn-gold" href="${ROLE_HOME[user.role]}">${icon('grid')} Back to dashboard</a>
      <button class="btn btn-light" data-logout>${icon('logout')} Sign out</button>`,
    stats: [
      { label: 'Role', value: ROLE_LABELS[user.role] },
      { label: 'Account status', value: profile.active === false ? 'Suspended' : 'Active' },
      { label: 'Member since', value: formatDate(profile.createdAt) },
      { label: 'Demo data', value: 'Local only' },
    ],
  })}

  <div class="grid gap-5 mt-5 lg:grid-cols-[1.3fr_1fr]">
    <div class="space-y-5">
      ${sectionCard({
        title: 'Notification preferences',
        subtitle: 'Saved in this browser for the demo',
        bodyHtml: `
          <form id="prefs-form" class="space-y-2">
            ${toggleField({ name: 'bookingAlerts', label: 'Booking alerts', checked: prefs.bookingAlerts, help: 'Accepted, rejected and completed bookings.' })}
            ${toggleField({ name: 'emailUpdates', label: 'Inquiry and approval updates', checked: prefs.emailUpdates, help: 'Buyer inquiries and administrator decisions.' })}
            ${toggleField({ name: 'marketDigest', label: 'Weekly market digest', checked: prefs.marketDigest, help: 'A weekly summary of new listings in your district.' })}
            ${toggleField({ name: 'compact', label: 'Compact tables', checked: prefs.compact, help: 'Show tighter rows in dashboard tables.' })}
            <button class="btn btn-primary mt-2" type="submit">${icon('check')} Save preferences</button>
          </form>`,
      })}

      ${sectionCard({
        title: 'Change password',
        subtitle: 'Demo only — never reuse a real password',
        bodyHtml: `
          <form id="password-form" class="grid gap-x-4 sm:grid-cols-2">
            ${inputField({ name: 'current', label: 'Current password', type: 'password', placeholder: 'demo123', cls: 'sm:col-span-2' })}
            ${inputField({ name: 'next', label: 'New password', type: 'password', help: 'At least 6 characters.' })}
            ${inputField({ name: 'confirm', label: 'Confirm new password', type: 'password' })}
            <div class="sm:col-span-2 err hidden" data-form-error role="alert"></div>
            <div class="sm:col-span-2"><button class="btn btn-primary" type="submit">${icon('key')} Update password</button></div>
          </form>`,
      })}

      ${sectionCard({
        title: 'Demo data',
        subtitle: 'Everything is stored in this browser',
        bodyHtml: `
          ${banner({ tone: 'amber', iconName: 'database', title: 'This is a front-end demonstration', text: 'Accounts, harvests and bookings live in localStorage. Clearing site data or resetting the demo erases your changes and signs you out.' })}
          <div class="flex flex-wrap gap-2 mt-3">
            <button class="btn btn-danger" data-reset>${icon('refresh')} Reset demo data</button>
            <a class="btn btn-outline" href="/marketplace">${icon('basket')} Open marketplace</a>
          </div>`,
      })}
    </div>

    <aside class="space-y-5">
      ${sectionCard({
        title: 'Account',
        bodyHtml: `
          <div class="flex items-center gap-3 mb-3">
            <span class="avatar avatar-lg">${esc(profile.fullName.split(' ').map((p) => p[0]).slice(0, 2).join(''))}</span>
            <div class="min-w-0">
              <div class="text-[14px] font-extrabold text-forest truncate">${esc(profile.fullName)}</div>
              <div class="text-[12px] text-stone-500 truncate">${esc(profile.email)}</div>
              <div class="mt-1">${statusBadge(profile.active === false ? 'suspended' : 'approved', profile.active === false ? 'Suspended' : 'Active')}</div>
            </div>
          </div>
          ${metaRow('Role', esc(ROLE_LABELS[profile.role]))}
          ${metaRow('Phone', esc(profile.phone || '—'))}
          ${metaRow('District', esc(profile.district || '—'))}
          ${metaRow('Email verified', statusBadge('approved', 'Demo account'))}
          <a class="btn btn-outline w-full mt-3" href="${settingsProfilePath(profile.role)}">${icon('user')} Edit profile details</a>`,
      })}
      ${sectionCard({ title: 'Security notes', bodyHtml: `
        <ul class="space-y-2 text-[12px] text-stone-600">
          <li class="flex gap-2">${icon('lock', 'w-4 h-4 text-brand-600 mt-0.5')} Passwords are stored as plain text in the demo.</li>
          <li class="flex gap-2">${icon('shield', 'w-4 h-4 text-brand-600 mt-0.5')} Sign-in is simulated, not real authentication.</li>
          <li class="flex gap-2">${icon('database', 'w-4 h-4 text-brand-600 mt-0.5')} Stage 3 replaces this with a real backend and sessions.</li>
        </ul>` })}
    </aside>
  </div>`;
}

function settingsProfilePath(role) {
  if (role === 'farmer') return '/farmer/profile';
  if (role === 'buyer') return '/buyer/profile';
  if (role === 'storage_provider') return '/storage/profile';
  if (role === 'transport_provider') return '/transport/profile';
  return '/settings';
}

export function mount({ root, user }) {
  root.querySelector('#prefs-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    savePreferences(user.id, {
      bookingAlerts: data.get('bookingAlerts') === 'on',
      emailUpdates: data.get('emailUpdates') === 'on',
      marketDigest: data.get('marketDigest') === 'on',
      compact: data.get('compact') === 'on',
    });
    showToast('Preferences saved.');
  });

  root.querySelector('#password-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    const data = Object.fromEntries(new FormData(form).entries());
    const errorBox = form.querySelector('[data-form-error]');
    errorBox.classList.add('hidden');
    const errors = {};
    if (!data.current) errors.current = 'Enter your current password.';
    if (!data.next || data.next.length < 6) errors.next = 'Use at least 6 characters.';
    if (data.next !== data.confirm) errors.confirm = 'The new passwords do not match.';
    applyFieldErrors(form, errors);
    if (Object.keys(errors).length) return;
    try {
      await changePassword(user.id, data.current, data.next);
      showToast('Password updated.');
      form.reset();
    } catch (error) {
      toastError(error);
      errorBox.textContent = error.message || 'Could not update the password.';
      errorBox.classList.remove('hidden');
    }
  });

  root.querySelector('[data-reset]')?.addEventListener('click', async () => {
    const ok = await confirmDialog({ title: 'Reset all demo data?', message: 'Every change you made will be erased and you will be signed out.', confirmText: 'Reset everything', danger: true });
    if (!ok) return;
    resetDemoData();
    logout();
    showToast('Demo data restored.', 'success');
    location.replace('/');
  });
}
