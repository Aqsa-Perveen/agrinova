// Account settings: preferences, password change, demo controls.
import { pageHeader, sectionCard, statusBadge, banner, metaRow } from '../../components/ui.js';
import { toggleField, inputField, applyFieldErrors } from '../../components/forms.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { PHOTOS, ROLE_LABELS, ROLE_HOME } from '../../config/constants.js';
import { getPreferences, savePreferences, changePassword, getUser } from '../../services/userService.js';
import { t } from '../../services/language.js';

export async function render({ user }) {
  const profile = await getUser(user.id);
  const prefs = await getPreferences(user.id);
  return `
  ${pageHeader({
    eyebrow: t('Account'),
    title: t('Settings'),
    subtitle: esc(t('Control your notifications, password and demo data. Business details live on your profile page.')),
    photo: PHOTOS.page.orchard,
    actionsHtml: `<a class="btn btn-gold" href="${ROLE_HOME[user.role]}">${icon('grid')} ${esc(t('Back to dashboard'))}</a>
      <button class="btn btn-light" data-logout>${icon('logout')} ${esc(t('Sign out'))}</button>`,
    stats: [
      { label: t('Role'), value: t(ROLE_LABELS[user.role]) },
      { label: t('Account status'), value: profile.active === false ? t('Suspended') : t('Active') },
      { label: t('Member since'), value: formatDate(profile.createdAt), display: formatDate(profile.createdAt) },
      { label: t('Session'), value: t('Secure cookie') },
    ],
  })}

  <div class="grid gap-5 mt-5 lg:grid-cols-[1.3fr_1fr]">
    <div class="space-y-5">
      ${sectionCard({
        title: t('Notification preferences'),
        subtitle: t('Saved to your account'),
        bodyHtml: `
          <form id="prefs-form" class="space-y-2">
            ${toggleField({ name: 'bookingAlerts', label: t('Booking alerts'), checked: prefs.bookingAlerts, help: t('Accepted, rejected and completed bookings.') })}
            ${toggleField({ name: 'emailUpdates', label: t('Inquiry and approval updates'), checked: prefs.emailUpdates, help: t('Buyer inquiries and administrator decisions.') })}
            ${toggleField({ name: 'marketDigest', label: t('Weekly market digest'), checked: prefs.marketDigest, help: t('A weekly summary of new listings in your district.') })}
            ${toggleField({ name: 'compact', label: t('Compact tables'), checked: prefs.compact, help: t('Show tighter rows in dashboard tables.') })}
            <button class="btn btn-primary mt-2" type="submit">${icon('check')} ${esc(t('Save preferences'))}</button>
          </form>`,
      })}

      ${sectionCard({
        title: t('Change password'),
        subtitle: t('Use at least 8 characters'),
        bodyHtml: `
          <form id="password-form" class="grid gap-x-4 sm:grid-cols-2">
            ${inputField({ name: 'current', label: t('Current password'), type: 'password', cls: 'sm:col-span-2' })}
            ${inputField({ name: 'next', label: t('New password'), type: 'password', help: t('At least 8 characters.') })}
            ${inputField({ name: 'confirm', label: t('Confirm new password'), type: 'password' })}
            <div class="sm:col-span-2 err hidden" data-form-error role="alert"></div>
            <div class="sm:col-span-2"><button class="btn btn-primary" type="submit">${icon('key')} ${esc(t('Update password'))}</button></div>
          </form>`,
      })}

      ${sectionCard({
        title: t('Your data'),
        subtitle: t('Stored on the AgriNova server'),
        bodyHtml: `
          ${banner({ tone: 'green', iconName: 'shield', title: t('Real accounts, real records'), text: t('Your profile, harvests and bookings are saved on the server. Signing in from another browser shows the same data.') })}
          <div class="flex flex-wrap gap-2 mt-3">
            <a class="btn btn-outline" href="/marketplace">${icon('basket')} ${esc(t('Open marketplace'))}</a>
          </div>`,
      })}
    </div>

    <aside class="space-y-5">
      ${sectionCard({
        title: t('Account'),
        bodyHtml: `
          <div class="flex items-center gap-3 mb-3">
            <span class="avatar avatar-lg">${esc(profile.fullName.split(' ').map((p) => p[0]).slice(0, 2).join(''))}</span>
            <div class="min-w-0">
              <div class="text-[14px] font-extrabold text-forest truncate">${esc(profile.fullName)}</div>
              <div class="text-[12px] text-stone-500 truncate">${esc(profile.email)}</div>
              <div class="mt-1">${statusBadge(profile.active === false ? 'suspended' : 'approved', profile.active === false ? t('Suspended') : t('Active'))}</div>
            </div>
          </div>
          ${metaRow(t('Role'), esc(t(ROLE_LABELS[profile.role])))}
          ${metaRow(t('Phone'), esc(profile.phone || '—'))}
          ${metaRow(t('District'), esc(profile.district ? t(profile.district) : '—'))}
          <a class="btn btn-outline w-full mt-3" href="${settingsProfilePath(profile.role)}">${icon('user')} ${esc(t('Edit profile details'))}</a>`,
      })}
      ${sectionCard({ title: t('Security notes'), bodyHtml: `
        <ul class="space-y-2 text-[12px] text-stone-600">
          <li class="flex gap-2">${icon('lock', 'w-4 h-4 text-brand-600 mt-0.5')} ${esc(t('Passwords are hashed; the server never stores them in plain text.'))}</li>
          <li class="flex gap-2">${icon('shield', 'w-4 h-4 text-brand-600 mt-0.5')} ${esc(t('Sessions use a short-lived access token and an httpOnly refresh cookie.'))}</li>
          <li class="flex gap-2">${icon('database', 'w-4 h-4 text-brand-600 mt-0.5')} ${esc(t('Signing out revokes the refresh token on the server.'))}</li>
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
  root.querySelector('#prefs-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    try {
      await savePreferences(user.id, {
        bookingAlerts: data.get('bookingAlerts') === 'on',
        emailUpdates: data.get('emailUpdates') === 'on',
        marketDigest: data.get('marketDigest') === 'on',
        compact: data.get('compact') === 'on',
      });
      showToast(t('Preferences saved.'));
    } catch (error) {
      toastError(error);
    }
  });

  root.querySelector('#password-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    const data = Object.fromEntries(new FormData(form).entries());
    const errorBox = form.querySelector('[data-form-error]');
    errorBox.classList.add('hidden');
    const errors = {};
    if (!data.current) errors.current = t('Enter your current password.');
    if (!data.next || data.next.length < 8) errors.next = t('Use at least 8 characters.');
    if (data.next !== data.confirm) errors.confirm = t('The new passwords do not match.');
    applyFieldErrors(form, errors);
    if (Object.keys(errors).length) return;
    try {
      await changePassword(user.id, data.current, data.next);
      showToast(t('Password updated.'));
      form.reset();
    } catch (error) {
      toastError(error);
      errorBox.textContent = error.message || t('Could not update the password.');
      errorBox.classList.remove('hidden');
    }
  });
}
