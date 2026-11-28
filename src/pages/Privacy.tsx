import { Link } from 'react-router-dom';
import { Kicker, ReportSection } from '../ui/Report';

/** Privacy — what OfferLens does with your letter and your account.
    Read as a document (28 Nov 2026): one section per promise, each
    with a teal spine. The wording is unchanged from before. */
export default function Privacy() {
  return (
    <div>
      <Kicker>Privacy</Kicker>
      <h1 className="mt-1 font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">
        Your letter stays yours.
      </h1>
      <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">
        OfferLens reads your offer letter to explain it. It does not keep the letter itself.
      </p>

      <div className="mt-8 space-y-4">
        <ReportSection title="On your device first">
          <p className="leading-relaxed text-ink-soft">
            When your browser can run on-device AI (Gemini Nano), the letter is read on your
            device and never leaves it.
          </p>
        </ReportSection>
        <ReportSection title="Cloud only if you agree">
          <p className="leading-relaxed text-ink-soft">
            When on-device AI is not available, OfferLens asks first. Only if you say yes is the
            letter sent to the cloud, through Firebase AI Logic, for extraction. Declining sends
            it nowhere.
          </p>
        </ReportSection>
        <ReportSection title="What is saved">
          <p className="leading-relaxed text-ink-soft">
            If you sign in and choose to save an analysis, OfferLens stores the extracted facts,
            the verification result and your questions in Supabase, tied to your account. The raw
            letter text is never saved, and an uploaded file is never sent anywhere or stored.
          </p>
        </ReportSection>
        <ReportSection title="What is never done">
          <p className="leading-relaxed text-ink-soft">
            Your data is not sold, and it is not shared with advertisers or anyone else.
          </p>
        </ReportSection>
        <ReportSection title="Your account">
          <p className="leading-relaxed text-ink-soft">
            Signing in uses email or Google, handled by Supabase Auth. You can ask the project
            owner to delete your saved analyses.
          </p>
        </ReportSection>
      </div>

      <p className="mt-8 text-sm text-muted">
        OfferLens is a hackathon project built for #BuildHybridAI 2026. It explains letters; it
        is not legal advice.
      </p>
      <Link
        to="/"
        className="mt-4 inline-block rounded-full bg-action px-4 py-2.5 font-medium text-white hover:bg-action-hover"
      >
        Go to Analyse
      </Link>
    </div>
  );
}
