// "Do-level approval" ka ek hi rule, ek hi jagah.
//
// Plan kehta hai: koi cheez public ya bookable tabhi hai jab
// 1. harvest published + available ho aur farmer active ho; ya
// 2. service approved + available ho, provider ka registration approved ho
//    aur provider active ho.
//
// Marketplace, services list, bookings aur shared logistics sab yahi helper
// use karte hain, taake ek jagah badalne se poora system theek rahe.

export const publicHarvestWhere = () => ({
  listingStatus: 'published',
  availability: 'available',
  farmer: { active: true },
});

export const publicServiceWhere = () => ({
  listingStatus: 'approved',
  availability: 'available',
  provider: { active: true, registrationStatus: 'approved' },
});

// Jab service pehle se load ho (provider ke saath) — booking se pehle check.
export const isServiceBookable = (service) =>
  Boolean(
    service &&
      service.listingStatus === 'approved' &&
      service.availability === 'available' &&
      service.provider?.active !== false &&
      service.provider?.registrationStatus === 'approved',
  );
