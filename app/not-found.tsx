import Link from "next/link";
import { buttonVariants } from "@/src/components/ui/button-variants";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#0D1117] text-[#E6EDF3] flex flex-col items-center justify-center px-4 text-center space-y-4">
      <p className="font-mono text-sm text-[#36C98F]">404</p>
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="text-sm text-[#919EAD] max-w-sm">
        The resource you requested does not exist or may have been deleted.
      </p>
      <Link
        href="/dashboard"
        className={buttonVariants({ variant: "secondary", size: "sm" })}
      >
        Return to Dashboard
      </Link>
    </div>
  );
}
