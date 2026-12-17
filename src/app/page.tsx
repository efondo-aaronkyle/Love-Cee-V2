import {
  ClipboardList,
  LayoutDashboard,
  Package,
  ReceiptText,
  ShieldCheck,
  Store,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const CORE_MODULES = [
  {
    name: "Point of Sale & Receipts",
    description:
      "Counter grid, instant cart math in minor units, atomic row-locked stock deduction, and 80mm/58mm thermal receipts.",
    icon: Store,
  },
  {
    name: "Inventory Management",
    description:
      "SKU catalog, low-stock threshold alerts in the header, and immutable inventory movement logs.",
    icon: Package,
  },
  {
    name: "Dashboard & Order History",
    description:
      "Timezone-accurate revenue KPIs, best-selling cookies & cheesecakes, and paginated order records.",
    icon: LayoutDashboard,
  },
  {
    name: "Sales & Stock Reports",
    description:
      "Date-filtered sales, product performance, and inventory valuation reports ready for print or export.",
    icon: ReceiptText,
  },
  {
    name: "Auth & Granular RBAC",
    description:
      "Cookie-based sessions with live permission checks across superadmin, admin, and counter roles.",
    icon: ShieldCheck,
  },
  {
    name: "Immutable Audit Logs",
    description:
      "Transactional activity trail capturing actor, action, module, and entity state across operations.",
    icon: ClipboardList,
  },
] as const;

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-12">
      <header className="space-y-4">
        <Badge className="bg-accent text-accent-foreground hover:bg-accent">
          Love.cee V2 • Foundation Ready
        </Badge>

        <div className="space-y-2">
          <h1 className="font-heading text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Love.cee POS &amp; Inventory
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Artisanal bakery point-of-sale and inventory workspace engineered
            for fast counter operations, atomic MySQL stock safety, and clean
            role-based governance.
          </p>
        </div>
      </header>

      <Separator className="my-8" />

      <section aria-labelledby="modules-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="modules-heading"
            className="font-heading text-xl font-medium text-foreground"
          >
            System Modules
          </h2>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            6 core domains configured
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_MODULES.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.name} className="bg-card">
                <CardHeader className="space-y-2 pb-2">
                  <div className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <CardTitle className="font-heading text-base font-medium">
                    {item.name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </main>
  );
}
