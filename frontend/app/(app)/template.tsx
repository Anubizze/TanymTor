/** A template remounts on every navigation, so each page arrives with the same short motion. */
export default function PageTransition({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
