import { Link } from 'react-router-dom';

/** Privacy — what OfferLens does with your letter and your account. */
export default function Privacy() {
  return (
    <div className="py-6">
      <p className="text-xs font-semibold tracking-widest text-accent-text uppercase">Privacy</p>
      <h1 className="mt-2 font-display text-4xl leading-[1.05] font-bold tracking-tight">
        Your letter stays yours.
      </h1>
      <div className="mt-4 max-w-2xl space-y-4 leading-relaxed text-ink-soft">
        <p>
          OfferLens reads your offer letter to explain it. It does not keep the letter itself.
        </p>
        <p>
          <strong className="font-semibold text-ink">On your device first.</strong> When your
          browser can run on-device AI (Gemini Nano), the letter is read on your device and never
          leaves it.
        </p>
        <p>
          <strong className="font-semibold text-ink">Cloud only if you agree.</strong> When
          on-device AI is not available, OfferLens asks first. Only if you say yes is the letter
          sent to the cloud, through Firebase AI Logic, for extraction. Declining sends it
          nowhere.
        </p>
        <p>
          <strong className="font-semibold text-ink">What is saved.</strong> If you sign in and
          choose to save an analysis, OfferLens stores the extracted facts, the verification
          result and your questions in Supabase, tied to your account. The raw letter text is
          never saved, and an uploaded file is never sent anywhere or stored.
        </p>
        <p>
          <strong className="font-semibold text-ink">What is never done.</strong> Your data is
          not sold, and it is not shared with advertisers or anyone else.
        </p>
        <p>
          <strong className="font-semibold text-ink">Your account.</strong> Signing in uses
          email or Google, handled by Supabase Auth. You can ask the project owner to delete your
          saved analyses.
        </p>
        <p>
          OfferLens is a hackathon project built for #BuildHybridAI 2026. It explains letters; it
          is not legal advice.
        </p>
      </div>
      <Link
        to="/"
        className="mt-6 inline-block rounded-full bg-action px-4 py-2.5 font-medium text-white hover:bg-action-hover"
      >
        Go to Analyse
      </Link>
    </div>
  );
}
