export default function AuctionDisplayLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* The page is an 80rem x 45rem stage, so it fills any 16:9 screen at the same proportions. */}
      <style>{`html { font-size: min(1.25vw, 2.2222vh); } body { overflow: hidden; }`}</style>
      {children}
    </>
  );
}
