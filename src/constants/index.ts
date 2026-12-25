export const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CAPTCHA_LENGTH = 4;
export const CAPTCHA_WIDTH = 112;
export const CAPTCHA_HEIGHT = 44;
export const CHAR_PALETTE = ['#e9d5ff', '#d8b4fe', '#fde68a', '#f0abfc', '#c4b5fd'];
export const LINE_PALETTE = [
  'rgba(168, 85, 247, 0.55)',
  'rgba(251, 191, 36, 0.45)',
  'rgba(216, 180, 254, 0.5)',
];

export const DEFAULT_TEXT_ICON = ['JJ20', '❤', 'FINAL LAP', 'JM', '★', '♫', 'JJ', '♪'];
export const DEFAULT_FONT_SIZE_RANGE: [number, number] = [6, 12];
export const DEFAULT_SPEED_RANGE: [number, number] = [2, 8];

export enum ROUTER_PATH {
  BASE = '/',
  LOGIN = '/login',
  HOME = '/home',
  TIME_LINE = '/timeline',
  CITY_LIST = '/city-list',
  CITY_DETAIL = '/city/:id',
  TICKETS = '/tickets',
  COLLECTION = '/collection',
  NOT_FOUND = '/404',
  ARTIST_INTRODUCTION = '/artist-introduction',
  MUSIC_LIST = '/music-list',
  MUSIC_PLAYER = '/music-player/:id',
}
