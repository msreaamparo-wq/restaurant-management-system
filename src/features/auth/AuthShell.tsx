import type { ReactNode } from "react";
const PHOTO = "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1400&q=80";
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <div className="auth__side"><img src={PHOTO} alt="" /></div>
      <div className="auth__main"><div className="auth__card">{children}</div></div>
    </div>
  );
}
