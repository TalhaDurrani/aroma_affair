// Re-mounted on every admin page change; the capsule nav (in the layout) stays put.
export default function AdminTemplate({ children }: { children: React.ReactNode }) {
  return <div className="admin-enter">{children}</div>;
}
