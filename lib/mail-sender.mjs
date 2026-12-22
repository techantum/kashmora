// Shared by Next.js and the standalone email worker. Keep the configured mailbox.
/** @param {string} from @param {string | undefined} brandName */
export function brandSender(from, brandName) {
  if (!brandName) return from // Jobs queued before support for branded senders.
  const address = from.match(/<([^<>]+)>/)?.[1] ?? from
  return { name: brandName, address: address.trim() }
}
