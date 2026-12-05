// Public user shape: password hash kabhi bahar nahi jata, Decimal fields numbers
// ban jati hain taake frontend ko string na mile.

export function publicUser(user) {
  if (!user) return null;

  return {
    id: user.id,
    role: user.role,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone ?? '',
    province: user.province ?? '',
    district: user.district ?? '',
    tehsil: user.tehsil ?? '',
    village: user.village ?? '',
    address: user.address ?? '',
    farmSize: user.farmSize == null ? null : Number(user.farmSize),
    landUnit: user.landUnit ?? '',
    soilType: user.soilType ?? '',
    irrigation: user.irrigation ?? '',
    experienceYears: user.experienceYears ?? null,
    businessName: user.businessName ?? '',
    description: user.description ?? '',
    registrationStatus: user.registrationStatus,
    registrationNote: user.registrationNote ?? '',
    active: user.active,
    createdAt: user.createdAt,
  };
}
