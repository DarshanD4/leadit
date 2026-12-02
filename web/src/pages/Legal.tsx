import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Legal() {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Workspace
        </Link>

        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          Data Transparency &amp; Privacy Notes
        </h1>
        <div className="mt-4 space-y-4 text-sm leading-relaxed text-slate-600">
          <p>
            <strong>Public Sources Only:</strong> Leadit inspects only publicly accessible company
            pages (such as homepage, about, and contact pages) and public search listings. It never
            logs into LinkedIn, Instagram, or gated directories.
          </p>
          <p>
            <strong>Verified Public vs. Pattern Guess:</strong> Emails extracted directly from a
            company&apos;s public website are marked <em>Verified Public</em>. Inferred domain
            formats for leadership contacts are clearly badged <em>Pattern Guess</em> and should be
            verified prior to outreach.
          </p>
          <p>
            <strong>Your Workspace Data:</strong> Your Offer Profile, saved company cards, notes, and
            pipeline statuses are stored securely in your private Firebase Firestore path (
            <code>users/&#123;uid&#125;</code>) accessible only when authenticated as your account.
          </p>
        </div>
      </div>
    </div>
  );
}
