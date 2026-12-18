import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { AnimatedContent } from "@/components/reactbits/animated-content";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AccessDeniedStateProps {
  requiredPermission?: string;
  fallbackHref?: string;
}

export function AccessDeniedState({
  requiredPermission,
  fallbackHref = "/pos",
}: AccessDeniedStateProps) {
  return (
    <div className="mx-auto flex max-w-md flex-1 items-center justify-center py-16">
      <AnimatedContent
        trigger="mount"
        distance={24}
        duration={0.48}
        ease="power3.out"
        className="w-full"
      >
        <Card className="w-full bg-card">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ShieldAlert className="size-6" aria-hidden="true" />
          </div>
          <CardTitle className="font-heading text-xl">
            Access Restricted
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 text-center">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Your current role does not have permission to view this section.
            Contact a Love Cee administrator if you need access.
          </p>
          {requiredPermission ? (
            <p className="font-mono text-xs text-muted-foreground">
              Required: {requiredPermission}
            </p>
          ) : null}
          <Link
            href={fallbackHref}
            className={buttonVariants({ variant: "default", size: "lg" })}
          >
            Return to Workspace
          </Link>
        </CardContent>
      </Card>
      </AnimatedContent>
    </div>
  );
}
