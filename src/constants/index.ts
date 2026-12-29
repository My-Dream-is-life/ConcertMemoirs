export const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CAPTCHA_LENGTH = 4;
export const CAPTCHA_WIDTH = 112;
export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 50;
export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 64;
export const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z0-9]+$/;
export const AUTH_REDIRECT_DELAY = 800;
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
  REGISTER = '/register',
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
