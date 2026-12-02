export type VehicleIconKind = 'car' | 'truck' | 'van' | 'bus' | 'other';

export function classifyVehicleKind(
  vehicleType?: string | null,
  vehicleName?: string | null,
): VehicleIconKind {
  const combined = `${vehicleType ?? ''} ${vehicleName ?? ''}`.toLowerCase();

  if (!combined.trim()) {
    return 'other';
  }

  if (
    combined.includes('фургон') ||
    combined.includes('микроавтобус') ||
    combined.includes('газель') ||
    combined.includes('transit') ||
    combined.includes('sprinter') ||
    combined.includes('van')
  ) {
    return 'van';
  }

  if (
    combined.includes('автобус') ||
    combined.includes('bus') ||
    combined.includes('паз') ||
    combined.includes('лиаз')
  ) {
    return 'bus';
  }

  if (
    combined.includes('грузов') ||
    combined.includes('тягач') ||
    combined.includes('самосвал') ||
    combined.includes('бортов') ||
    combined.includes('камаз') ||
    combined.includes('kamaz') ||
    combined.includes('man') ||
    combined.includes('volvo fh') ||
    combined.includes('truck')
  ) {
    return 'truck';
  }

  if (
    combined.includes('легков') ||
    combined.includes('седан') ||
    combined.includes('хэтч') ||
    combined.includes('универсал') ||
    combined.includes('кроссовер') ||
    combined.includes('внедорож') ||
    combined.includes('lada') ||
    combined.includes('лада') ||
    combined.includes('car')
  ) {
    return 'car';
  }

  return 'other';
}

export function getVehicleSvgMarkup(kind: VehicleIconKind, strokeColor = '#ffffff'): string {
  switch (kind) {
    case 'car':
      return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`;
    case 'truck':
      return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`;
    case 'van':
      return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H4a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h2"/><path d="M10 4h4.5a2 2 0 0 1 1.7.95l2.3 3.7a2 2 0 0 1 .3 1.05V16a1 1 0 0 1-1 1h-1"/><path d="M9 17h6"/><path d="M10 4v6h8.5"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>`;
    case 'bus':
      return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>`;
    default:
      return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/></svg>`;
  }
}
