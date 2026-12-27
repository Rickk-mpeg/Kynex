import { configured } from '../data/remote';
export const demo =
  !configured || typeof window === 'undefined' || localStorage.getItem('kynex.email') !== 'enabled';
