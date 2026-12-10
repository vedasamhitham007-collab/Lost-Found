import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-md items-center px-4">
      <Card gradient className="w-full">
        <CardContent className="flex flex-col items-center p-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-400/30 bg-teal-500/15 text-teal-400 shadow-[0_0_24px_rgba(45,212,191,0.3)]">
            <Compass className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-heading text-2xl font-bold">
            Page or Item Not Found
          </h1>
          <p className="mt-2 text-sm text-[var(--muted-foreground)]">
            The report you are looking for may be private, resolved, or does not exist.
          </p>
          <div className="mt-6 flex gap-3">
            <Link href="/">
              <Button variant="outline">Home</Button>
            </Link>
            <Link href="/browse">
              <Button>Browse Found Items</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
