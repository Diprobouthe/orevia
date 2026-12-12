export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
export const startLogin = () => {
  const returnTo = window.location.pathname + window.location.search;
  window.location.assign("/api/auth/google?returnTo=" + encodeURIComponent(returnTo));
};
