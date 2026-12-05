// Notifications aur activity feed banane ka ek hi raasta.
//
// Sab kuch `tx` (transaction) ke andar chalta hai, taake jis transaction mein
// asli kaam hota hai usi mein notification bhi bane — ya dono banen ya koi
// nahi. Aadha kaam hona (inquiry ban jaye magar farmer ko khabar na ho) sab se
// bara masla hota hai.
//
// Matn frontend ki services (notificationService.js, marketplaceService.js,
// bookingService.js) se bilkul wahi rakha gaya hai.

// Ek ya zyada users ko ek hi notification. Duplicate ids khud nikal jate hain.
export async function notify(tx, userIds, { title, message, type = 'info' }) {
  const targets = [...new Set(userIds.filter(Boolean))];
  if (!targets.length) return;

  await tx.notification.createMany({
    data: targets.map((userId) => ({ userId, title, message, type })),
  });
}

// Sab active admins ko (jaise nayi listing ya report).
export async function notifyAdmins(tx, payload) {
  const admins = await tx.user.findMany({
    where: { role: 'admin', active: true },
    select: { id: true },
  });
  await notify(tx, admins.map((admin) => admin.id), payload);
}

// Activity feed ki ek entry, aur woh kis kis ko dikhe.
export async function logActivity(tx, userIds, { title, message, type = 'info' }) {
  const activity = await tx.activity.create({ data: { title, message, type } });
  const targets = [...new Set(userIds.filter(Boolean))];

  if (targets.length) {
    await tx.activityUser.createMany({
      data: targets.map((userId) => ({ activityId: activity.id, userId })),
    });
  }

  return activity;
}
