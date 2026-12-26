export default function AuctionOverlayLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* See-through for OBS. Sizes on the page are in rem, so scaling the root font
          (16px at 1280 wide) fills the same share of a 720p or 1080p stream. */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        html { font-size: 1.25vw; }
        html, body { background: transparent !important; }
      `,
        }}
      />
      {children}
    </>
  );
}
