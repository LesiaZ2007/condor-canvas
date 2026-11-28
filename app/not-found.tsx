import Link from "next/link";
import type { CSSProperties } from "react";
import { themeVars } from "@/theme/themes";
import { CondorMark } from "@/ui/icons";

export const metadata = {
  title: "404 · Condor Canvas",
};

/** Custom 404 matching the studio desk home theme and card aesthetic. */
export default function NotFound() {
  return (
    <main
      className="cc-theme cc-home"
      data-theme="studio"
      style={{
        ...(themeVars("studio") as CSSProperties),
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
      }}
    >
      <div
        style={{
          width: "min(440px, 100%)",
          background: "var(--cc-card)",
          borderRadius: 6,
          padding: "36px 28px",
          boxShadow: "var(--cc-shadow)",
          border: "1px solid var(--cc-line)",
          textAlign: "center",
          display: "grid",
          gap: 16,
          justifyItems: "center",
        }}
      >
        <span style={{ color: "var(--cc-accent)" }}><CondorMark size={40} /></span>
        <span
          style={{
            fontFamily: "var(--cc-ui)",
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "var(--cc-muted)",
          }}
        >
          404 · Page not found
        </span>
        <h1
          style={{
            margin: 0,
            fontFamily: "var(--cc-heading)",
            fontWeight: 500,
            fontSize: 28,
            color: "var(--cc-ink)",
          }}
        >
          That sheet isn&rsquo;t on this desk
        </h1>
        <p style={{ margin: 0, color: "var(--cc-muted)", fontSize: 15, lineHeight: 1.55, maxWidth: "36ch" }}>
          Check the address, open your saved boards, or jump straight into the live sample board.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", marginTop: 6 }}>
          <Link
            href="/"
            style={{
              padding: "10px 18px",
              borderRadius: 4,
              background: "var(--cc-accent)",
              color: "#ffffff",
              fontSize: 14,
              fontWeight: 500,
              textDecoration: "none",
            }}
          >
            All boards
          </Link>
          <a
            href="/demo"
            style={{
              padding: "10px 18px",
              borderRadius: 4,
              background: "transparent",
              color: "var(--cc-accent)",
              border: "1.5px solid var(--cc-line)",
              fontSize: 14,
              fontWeight: 500,
              textDecoration: "none",
            }}
          >
            Try demo board
          </a>
        </div>
        <a
          href="https://lastivka.dev/guide/condor/"
          rel="noopener"
          style={{ fontSize: 13, color: "var(--cc-muted)", textDecoration: "none" }}
        >
          Back to Lastivka field guide ↗
        </a>
      </div>
    </main>
  );
}
