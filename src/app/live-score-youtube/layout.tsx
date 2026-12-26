export default function YouTubeLiveScoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen font-sans overflow-hidden">
      {/* 
        This style tag forces the global body to become transparent 
        ONLY on this specific page, overriding the default bg-slate-900.
        Sizes on the page are in rem, so scaling the root font (16px at 1280 wide)
        makes the scoreboard fill the same share of a 720p or 1080p stream.
      */}
      <style dangerouslySetInnerHTML={{ __html: `
        html { font-size: 1.25vw; }
        html, body { background: transparent !important; background-color: transparent !important; background-image: none !important; }
      `}} />
      {children}
    </div>
  );
}
