/** A change that was accepted, or the reason why it was refused. */
export type Result<T> = { ok: true; value: T } | { ok: false; problem: string };

export const accept = <T>(value: T): Result<T> => ({ ok: true, value });
export const refuse = (problem: string): Result<never> => ({ ok: false, problem });
