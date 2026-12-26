export const APP_NAME = 'Ridely';

// Ridely brand: black, white and a bright, warm yellow, tuned to sit well next to iOS.
export const colors = {
  yellow: '#FFD60A',
  yellowDark: '#E5B800',
  yellowSoft: 'rgba(255,214,10,0.22)',
  black: '#0A0A0B',
  ink: '#1C1C1E',
  white: '#FFFFFF',
  gray: '#6E6E73',
  muted: '#A1A1A6',
  surface: 'rgba(118,118,128,0.12)', // iOS fill: works on white and on glass
  border: '#E5E5EA',
  danger: '#FF3B30',
  success: '#34C759',
};

export const radius = { sm: 12, md: 18, lg: 32, pill: 999 };

// Soft shadow for sheets that sit on the map
export const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.1,
  shadowRadius: 24,
  shadowOffset: { width: 0, height: -6 },
  elevation: 16,
};

// Small floating things: map buttons, pins, chips
export const float = {
  shadowColor: '#000',
  shadowOpacity: 0.14,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 8,
};

export const type = {
  hero: { fontSize: 34, fontWeight: '800', letterSpacing: -0.8 },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
  headline: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2 },
  body: { fontSize: 16, fontWeight: '400' },
  caption: { fontSize: 13, fontWeight: '500' },
};

// Glass: frosted panels on glowing backgrounds
export const glass = {
  darkFill: 'rgba(255,255,255,0.08)',
  darkBorder: 'rgba(255,255,255,0.22)',
  darkInput: 'rgba(255,255,255,0.12)',
  darkText: '#FFFFFF',
  darkSub: 'rgba(255,255,255,0.65)',
  lightFill: 'rgba(255,255,255,0.72)',
  lightBorder: 'rgba(255,255,255,0.9)',
  glowYellow: '#FFD60A',
  glowAmber: '#FF9F0A',
  glowCream: '#FFF1A8',
};
