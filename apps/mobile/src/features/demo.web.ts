import { configured } from '../data/remote';
// A local workspace is explicitly selected, never implicitly linked to a login.
export const demo =
  !configured ||
  typeof window === 'undefined' ||
  (localStorage.getItem('kynex.email') === 'local' &&
    !['/conta', '/conta/'].includes(location.pathname));
