/**
 * The on-device empty-extraction failure state (29 Nov 2026): Nano
 * ran but returned no usable facts from the letter, so there is no
 * fact sheet to show — and the app must not present an empty sheet
 * as though the letter says nothing. Two honest ways forward: try
 * the same letter on this device again, or run it in the cloud
 * (ask-first, as always — the button only opens the consent panel).
 */
export default function ExtractionFailed({
  onRetryOnDevice,
  onUseCloud,
}: {
  onRetryOnDevice: () => void;
  onUseCloud: () => void;
}) {
  return (
    <div className="mt-6 rounded-lg border border-amber/60 bg-amber/10 p-5" role="alert">
      <p className="font-medium">On-device extraction didn&rsquo;t return any facts.</p>
      <p className="mt-1 text-sm text-ink-soft">
        Gemini Nano ran on this device but came back with nothing usable from the letter, so
        there is no fact sheet to show — and nothing was saved. Your letter never left this
        device. This looks like a one-off on-device failure: try again, or run it in the cloud
        instead.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onRetryOnDevice}
          className="rounded-full bg-action px-4 py-2.5 text-sm font-medium text-white hover:bg-action-hover motion-safe:active:scale-[0.98]"
        >
          Try again on this device
        </button>
        <button
          type="button"
          onClick={onUseCloud}
          className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm hover:border-accent-text"
        >
          Use cloud instead
        </button>
      </div>
      <p className="mt-3 text-xs text-muted">
        Trying again re-runs the same letter on this device. &ldquo;Use cloud instead&rdquo; asks
        first — nothing is sent until you confirm.
      </p>
    </div>
  );
}
