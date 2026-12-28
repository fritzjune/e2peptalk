/** Allows same-site paths (with query) only, so the gate cannot be used as an open redirect. */
export const safeNext = (next: string) => (/^\/(?![/\\])[^\\\s]*$/.test(next) ? next : '/');
