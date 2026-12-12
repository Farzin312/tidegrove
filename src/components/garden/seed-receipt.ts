/**
 * One submission may need several trips to the garden. Keep its receipt until
 * acknowledgement, including when a response was lost after the database write.
 * The form supplies the same ordered fields on each attempt.
 */
export function createSeedReceipt() {
  let pending: { signature: string; key: string } | undefined;
  return {
    prepare<T extends object>(draft: T) {
      const signature = JSON.stringify(draft);
      if (pending?.signature !== signature) {
        const key = typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, "0")).join("");
        pending = { signature, key };
      }
      return { ...draft, idempotencyKey: pending.key };
    },
    confirm(key: string) {
      if (pending?.key === key) pending = undefined;
    },
  };
}
