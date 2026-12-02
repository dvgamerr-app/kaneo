import { Link } from "@tanstack/react-router";
import { Link2Off } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { KaneoBranding } from "@/components/public-project/kaneo-branding";
import { Button } from "@/components/ui/button";

export function SharedWikiExpired() {
  const { t } = useTranslation();
  const title = t("common:wiki.linkExpired.title");
  useEffect(() => {
    document.title = title;
  }, [title]);
  return (
    <main className="relative flex min-h-svh w-full flex-col items-center justify-center overflow-hidden bg-background px-6 py-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,var(--color-muted)_1px,transparent_1px)] bg-size-[22px_22px] opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]"
      />
      <section className="relative flex w-full max-w-md flex-col items-center gap-6 rounded-2xl border bg-card px-8 py-10 text-center shadow-sm">
        <div className="relative">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-muted ring-8 ring-muted/40">
            <Link2Off className="size-8 text-muted-foreground" aria-hidden />
          </div>
          <span className="absolute -top-2 -right-4 rounded-full border bg-background px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
            404
          </span>
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t("common:wiki.linkExpired.description")}
          </p>
        </div>
        <Button variant="outline" render={<Link to="/" />}>
          {t("common:wiki.linkExpired.home")}
        </Button>
      </section>
      <footer className="relative mt-8 text-xs text-muted-foreground">
        <KaneoBranding />
      </footer>
    </main>
  );
}
