/**
 * WhatsApp and SMS share links for a church. Plain links, no client JS, so this
 * works in Server and Client Components alike.
 */
export function ShareLinks({ name, url, compact = false }: { name: string; url: string; compact?: boolean }) {
  const text = encodeURIComponent(`${name}\n${url}`);
  const cls = compact ? "btn-quiet px-3 py-1.5 text-sm" : "btn-quiet";
  return (
    <>
      <a href={`https://wa.me/?text=${text}`} target="_blank" rel="noreferrer" className={cls}>
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="mr-1.5 inline-block align-[-2px]">
          <path
            fill="#25D366"
            d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.2 1.4 2.5 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2 .9c.3.2.5.2.6.4.1.1.1.7-.1 1.3z"
          />
        </svg>
        WhatsApp
      </a>
      {/* "sms:?&body=" works on both iOS and Android. */}
      <a href={`sms:?&body=${text}`} className={cls}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="mr-1.5 inline-block align-[-3px]">
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
        </svg>
        Text message
      </a>
    </>
  );
}
