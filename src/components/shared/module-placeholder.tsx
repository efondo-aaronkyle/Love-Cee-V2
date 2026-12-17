import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "./page-header";

interface ModulePlaceholderProps {
  title: string;
  description: string;
  phaseLabel: string;
  scopeNote: string;
}

export function ModulePlaceholder({
  title,
  description,
  phaseLabel,
  scopeNote,
}: ModulePlaceholderProps) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={description} />

      <Card className="max-w-2xl bg-card">
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
          <CardTitle className="font-heading text-lg font-medium">
            {title} Workspace
          </CardTitle>
          <Badge className="bg-accent text-accent-foreground hover:bg-accent">
            {phaseLabel}
          </Badge>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {scopeNote}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
