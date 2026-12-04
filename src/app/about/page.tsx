import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description: "Mizpah is Hebrew for watchtower. A place of prayer for Catholic buddies.",
};

export default function AboutPage() {
  return (
    <div className="sheet max-w-prose space-y-5 p-6 sm:p-8">
      <h1 className="h-display text-[clamp(34px,5vw,48px)]">About Mizpah</h1>
      <p className="text-lg text-ink-soft">A place of prayer for Catholic buddies.</p>

      <h2 className="h-section">What the name means</h2>
      <p>Mizpah is Hebrew for &ldquo;watchtower&rdquo;.</p>

      <h3 className="font-extrabold">A place of prayer</h3>
      <blockquote className="border-l-4 border-line pl-4">
        <p>
          &hellip;they came to Mizpah, opposite Jerusalem, because Israel formerly had a place of prayer in Mizpah.
        </p>
        <footer className="text-sm text-ink-soft">1 Maccabees 3:46</footer>
      </blockquote>
      <p>It is also where Samuel gathered all Israel to pray (1 Samuel 7:5&ndash;6).</p>

      <h3 className="font-extrabold">Where God stands between us</h3>
      <blockquote className="border-l-4 border-line pl-4">
        <p>The LORD watch between you and me, when we are absent one from the other.</p>
        <footer className="text-sm text-ink-soft">Genesis 31:49, RSV-CE</footer>
      </blockquote>
      <p>
        Laban said it to Jacob as they made a covenant, with God as watchman and witness between them. Here, God stands
        at the centre, between every buddy, wherever they are.
      </p>

      <p>We are projecting only one: Jesus.</p>

      <h2 className="h-section">Where the church list comes from</h2>
      <p>
        Most churches are added by members. Some parishes were first listed from the public parish directories of their
        own dioceses, such as the Archdiocese of Thrissur and the Diocese of Mananthavady. Each of those church pages links
        back to its source and says so until a member has checked it.
      </p>

      <p className="border-t border-line pt-4 text-sm text-ink-soft">
        An independent initiative by lay Catholics. Not an official website of the Catholic Church or any diocese.
      </p>
    </div>
  );
}
