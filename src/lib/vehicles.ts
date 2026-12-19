export type VehicleKind = 'CAR' | 'MOTORBIKE';

export const CAR_MAKES: Record<string, string[]> = {
  Toyota: ['Corolla', 'Fielder', 'Axio', 'Premio', 'Allion', 'Vitz', 'Passo', 'Ractis', 'Probox', 'Succeed', 'Noah', 'Voxy', 'Harrier', 'RAV4', 'Prado', 'Land Cruiser', 'Hilux', 'Hiace', 'Auris', 'Mark X', 'Crown'],
  Nissan: ['Note', 'X-Trail', 'Serena', 'Juke', 'Navara', 'Teana', 'March', 'Wingroad', 'Sylphy', 'Tiida', 'Patrol', 'Hardbody'],
  Subaru: ['Forester', 'Outback', 'XV', 'Impreza', 'Legacy', 'Levorg', 'WRX'],
  Mazda: ['Demio', 'Axela', 'Atenza', 'CX-3', 'CX-5', 'CX-8', 'Bongo', 'Verisa'],
  Honda: ['Fit', 'Vezel', 'CR-V', 'Civic', 'Accord', 'Shuttle', 'Insight', 'Stepwgn'],
  Suzuki: ['Alto', 'Swift', 'Escudo', 'Jimny', 'Every', 'Wagon R', 'Vitara'],
  Mitsubishi: ['Outlander', 'Pajero', 'Lancer', 'RVR', 'Mirage', 'L200', 'Delica'],
  Isuzu: ['D-Max', 'MU-X', 'NQR', 'FRR', 'FVR'],
  'Mercedes-Benz': ['C-Class', 'E-Class', 'S-Class', 'GLC', 'GLE', 'Actros', 'Axor'],
  BMW: ['3 Series', '5 Series', 'X1', 'X3', 'X5', 'X6'],
  Volkswagen: ['Golf', 'Passat', 'Tiguan', 'Touareg', 'Polo'],
  Ford: ['Ranger', 'Everest', 'Fiesta', 'Focus'],
  'Land Rover': ['Defender', 'Discovery', 'Range Rover', 'Range Rover Sport'],
  Hyundai: ['Tucson', 'Santa Fe', 'Elantra', 'Creta', 'i10'],
  Kia: ['Sportage', 'Sorento', 'Seltos', 'Rio', 'Cerato'],
  Peugeot: ['208', '3008', '508', 'Partner'],
  Other: [],
};

export const MOTORBIKE_MAKES: Record<string, string[]> = {
  Boxer: ['Bajaj Boxer 100', 'Bajaj Boxer 150', 'BM 100', 'BM 150'],
  TVS: ['HLX 100', 'HLX 125', 'HLX 150', 'Star HLX', 'Apache'],
  Bajaj: ['Boxer', 'Pulsar', 'Discover', 'Platina'],
  Honda: ['CB125', 'CBF150', 'ACE 110', 'XR150'],
  Yamaha: ['YBR125', 'Crux', 'XTZ125'],
  Haojue: ['HJ110', 'HJ125', 'HJ150', 'Express'],
  Suzuki: ['GN125', 'EN125'],
  Other: [],
};

export function makesFor(kind: VehicleKind): string[] {
  const map = kind === 'MOTORBIKE' ? MOTORBIKE_MAKES : CAR_MAKES;
  return Object.keys(map);
}

export function modelsFor(kind: VehicleKind, make: string): string[] {
  const map = kind === 'MOTORBIKE' ? MOTORBIKE_MAKES : CAR_MAKES;
  return map[make] ?? [];
}

/** Matches motorbike service entries from carwash_services or inventory without hardcoding prices. */
export function isMotorbikeService(service: { name?: unknown; category?: unknown }): boolean {
  return /motorbike|motorcycle|boda/i.test(`${String(service.name ?? '')} ${String(service.category ?? '')}`);
}
