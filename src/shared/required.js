// Browser allocation and template lookups can fail. Never pass a missing resource to a draw call.
/** @template T @param {T|null|undefined} value @param {string} name @returns {T} */
export function required(value, name) {
  if (value == null) throw new Error('Missing ' + name);
  return value;
}
