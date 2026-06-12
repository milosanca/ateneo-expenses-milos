"use client";

import {
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type SetStateAction,
} from "react";
import { Cell, Pie, PieChart } from "recharts";
import { CalendarDays, Hammer, Plus, Trash2, WalletCards } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

type ExpenseStatus = "Paid" | "Planned";
type ProjectCurrency = "RON" | "EUR";

type Expense = {
  id: string;
  title: string;
  vendor: string;
  category: string;
  amount: number;
  date: string;
  status: ExpenseStatus;
  notes: string;
};

const categories = [
  "Materials",
  "Labor",
  "Furniture",
  "Appliances",
  "Permits",
  "Design",
  "Other",
];

const categoryColors = [
  "#f97316",
  "#14b8a6",
  "#8b5cf6",
  "#ec4899",
  "#eab308",
  "#3b82f6",
  "#22c55e",
];

const defaultExpenses: Expense[] = [
  {
    id: "sample-1",
    title: "Bathroom tiles",
    vendor: "Tile supplier",
    category: "Materials",
    amount: 1280,
    date: "2026-05-10",
    status: "Paid",
    notes: "Wall and floor tiles for main bathroom.",
  },
  {
    id: "sample-2",
    title: "Electrical rough-in",
    vendor: "Electrician",
    category: "Labor",
    amount: 2300,
    date: "2026-05-18",
    status: "Planned",
    notes: "Includes new outlets and panel work.",
  },
  {
    id: "sample-3",
    title: "Kitchen appliances deposit",
    vendor: "Appliance store",
    category: "Appliances",
    amount: 950,
    date: "2026-05-21",
    status: "Paid",
    notes: "Deposit for oven and dishwasher.",
  },
];

const chartConfig = {
  Materials: { label: "Materials", color: categoryColors[0] },
  Labor: { label: "Labor", color: categoryColors[1] },
  Furniture: { label: "Furniture", color: categoryColors[2] },
  Appliances: { label: "Appliances", color: categoryColors[3] },
  Permits: { label: "Permits", color: categoryColors[4] },
  Design: { label: "Design", color: categoryColors[5] },
  Other: { label: "Other", color: categoryColors[6] },
} satisfies ChartConfig;

const emptyForm = {
  title: "",
  vendor: "",
  category: "Materials",
  amount: "",
  date: new Date().toISOString().slice(0, 10),
  status: "Paid" as ExpenseStatus,
  notes: "",
};

function createCurrencyFormatter(currency: ProjectCurrency) {
  return new Intl.NumberFormat("ro-RO", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "RON" ? 0 : 2,
  });
}

function createExpenseId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getBudgetTone(progress: number) {
  if (progress >= 90) {
    return {
      card: "border-red-200 bg-red-50/80",
      text: "text-red-700",
      detail: "text-red-600",
      progress:
        "[&_[data-slot=progress-indicator]]:bg-red-500 [&_[data-slot=progress-track]]:bg-red-100",
    };
  }

  if (progress >= 70) {
    return {
      card: "border-amber-200 bg-amber-50/80",
      text: "text-amber-700",
      detail: "text-amber-600",
      progress:
        "[&_[data-slot=progress-indicator]]:bg-amber-500 [&_[data-slot=progress-track]]:bg-amber-100",
    };
  }

  return {
    card: "border-emerald-200 bg-emerald-50/80",
    text: "text-emerald-700",
    detail: "text-emerald-600",
    progress:
      "[&_[data-slot=progress-indicator]]:bg-emerald-500 [&_[data-slot=progress-track]]:bg-emerald-100",
  };
}

function getStatusClassName(status: ExpenseStatus) {
  return status === "Paid"
    ? "border-emerald-200 bg-emerald-100 text-emerald-800"
    : "border-amber-200 bg-amber-100 text-amber-800";
}

function parseSnapshot<T>(snapshot: string, fallback: T) {
  try {
    return JSON.parse(snapshot) as T;
  } catch {
    return fallback;
  }
}

function useLocalStorageState<T>(
  key: string,
  fallback: T,
): [T, Dispatch<SetStateAction<T>>] {
  const fallbackSnapshot = useMemo(() => JSON.stringify(fallback), [fallback]);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const eventName = `local-storage:${key}`;

      window.addEventListener(eventName, onStoreChange);
      window.addEventListener("storage", onStoreChange);

      return () => {
        window.removeEventListener(eventName, onStoreChange);
        window.removeEventListener("storage", onStoreChange);
      };
    },
    [key],
  );

  const getSnapshot = useCallback(() => {
    if (typeof window === "undefined") {
      return fallbackSnapshot;
    }

    return window.localStorage.getItem(key) ?? fallbackSnapshot;
  }, [fallbackSnapshot, key]);

  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => fallbackSnapshot,
  );

  const value = useMemo(
    () => parseSnapshot<T>(snapshot, fallback),
    [fallback, snapshot],
  );

  const setValue = useCallback<Dispatch<SetStateAction<T>>>(
    (nextValue) => {
      const currentValue = parseSnapshot<T>(getSnapshot(), fallback);
      const resolvedValue =
        typeof nextValue === "function"
          ? (nextValue as (current: T) => T)(currentValue)
          : nextValue;

      window.localStorage.setItem(key, JSON.stringify(resolvedValue));
      window.dispatchEvent(new Event(`local-storage:${key}`));
    },
    [fallback, getSnapshot, key],
  );

  return [value, setValue];
}

export function ExpenseTracker() {
  const [budget, setBudget] = useLocalStorageState("remodel-budget", 25000);
  const [expenses, setExpenses] = useLocalStorageState(
    "remodel-expenses",
    defaultExpenses,
  );
  const [projectCurrency, setProjectCurrency] =
    useLocalStorageState<ProjectCurrency>("project-currency", "RON");
  const [eurToRonRate, setEurToRonRate] = useLocalStorageState(
    "eur-to-ron-rate",
    5,
  );
  const [form, setForm] = useState(emptyForm);
  const safeEurToRonRate =
    Number.isFinite(eurToRonRate) && eurToRonRate > 0 ? eurToRonRate : 5;
  const budgetTone = getBudgetTone(
    budget > 0
      ? Math.min(
          (expenses.reduce((sum, expense) => sum + expense.amount, 0) /
            budget) *
            100,
          100,
        )
      : 0,
  );
  const currencyFormatter = useMemo(
    () => createCurrencyFormatter(projectCurrency),
    [projectCurrency],
  );

  const formatCurrency = useCallback(
    (amountRon: number) => {
      const amount =
        projectCurrency === "EUR" ? amountRon / safeEurToRonRate : amountRon;

      return currencyFormatter.format(amount);
    },
    [currencyFormatter, projectCurrency, safeEurToRonRate],
  );

  const amountFromProjectCurrency = useCallback(
    (amount: number) =>
      projectCurrency === "EUR" ? amount * safeEurToRonRate : amount,
    [projectCurrency, safeEurToRonRate],
  );

  const budgetInputValue = useMemo(() => {
    if (projectCurrency === "EUR") {
      return Number((budget / safeEurToRonRate).toFixed(2));
    }

    return budget;
  }, [budget, projectCurrency, safeEurToRonRate]);

  const totals = useMemo(() => {
    const spent = expenses.reduce((sum, expense) => sum + expense.amount, 0);
    const paid = expenses
      .filter((expense) => expense.status === "Paid")
      .reduce((sum, expense) => sum + expense.amount, 0);
    const planned = spent - paid;
    const remaining = budget - spent;
    const progress = budget > 0 ? Math.min((spent / budget) * 100, 100) : 0;

    return { spent, paid, planned, remaining, progress };
  }, [budget, expenses]);

  const categoryTotals = useMemo(
    () =>
      categories
        .map((category, index) => {
          const total = expenses
            .filter((expense) => expense.category === category)
            .reduce((sum, expense) => sum + expense.amount, 0);

          return {
            category,
            total,
            fill: categoryColors[index],
          };
        })
        .filter((item) => item.total > 0),
    [expenses],
  );

  const sortedExpenses = useMemo(
    () =>
      [...expenses].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      ),
    [expenses],
  );

  function addExpense(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const enteredAmount = Number(form.amount);

    if (!Number.isFinite(enteredAmount) || enteredAmount <= 0) {
      return;
    }

    const amount = amountFromProjectCurrency(enteredAmount);

    setExpenses((current) => [
      {
        id: createExpenseId(),
        title: form.title.trim() || `${form.category} expense`,
        vendor: form.vendor.trim(),
        category: form.category,
        amount,
        date: form.date,
        status: form.status,
        notes: form.notes.trim(),
      },
      ...current,
    ]);
    setForm({ ...emptyForm, date: new Date().toISOString().slice(0, 10) });
  }

  function removeExpense(expenseId: string) {
    setExpenses((current) =>
      current.filter((expense) => expense.id !== expenseId),
    );
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,#fed7aa,transparent_30%),radial-gradient(circle_at_top_right,#bfdbfe,transparent_28%),linear-gradient(180deg,#fff7ed_0%,#f8fafc_45%,#eef2ff_100%)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <section className="flex flex-col gap-4 overflow-hidden rounded-3xl border border-white/70 bg-white/85 p-6 shadow-xl shadow-orange-100/60 backdrop-blur lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <Badge
              variant="secondary"
              className="mb-4 border-orange-200 bg-orange-100 text-orange-800"
            >
              Family Milos remodel fund
            </Badge>
            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-6xl">
              Apartment expenses for{" "}
              <span className="bg-gradient-to-r from-orange-600 via-pink-600 to-blue-600 bg-clip-text text-transparent">
                Family Milos
              </span>
              .
            </h1>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-slate-600">
              Add an expense value, choose the remodeling category, and the pie
              chart will show where your apartment budget is going. Kara the
              dog gets an honorary seat as project supervisor.
            </p>
          </div>

          <div className="grid gap-4 rounded-2xl border border-orange-100 bg-white p-4 shadow-sm sm:min-w-80">
            <div className="grid gap-2">
              <Label htmlFor="project-currency">Project currency</Label>
              <select
                id="project-currency"
                value={projectCurrency}
                onChange={(event) =>
                  setProjectCurrency(event.target.value as ProjectCurrency)
                }
                className="h-9 rounded-lg border border-input bg-background px-3 text-sm font-semibold shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="RON">RON</option>
                <option value="EUR">EUR</option>
              </select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="eur-rate">EUR value in RON</Label>
              <Input
                id="eur-rate"
                min="0.01"
                step="0.01"
                type="number"
                value={eurToRonRate}
                onChange={(event) => setEurToRonRate(Number(event.target.value))}
                className="text-lg font-semibold"
              />
              <p className="text-xs text-muted-foreground">
                1 EUR = {safeEurToRonRate} RON
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="budget">Project budget ({projectCurrency})</Label>
              <Input
                id="budget"
                min="0"
                step="0.01"
                type="number"
                value={budgetInputValue}
                onChange={(event) =>
                  setBudget(amountFromProjectCurrency(Number(event.target.value)))
                }
                className="text-lg font-semibold"
              />
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            icon={<WalletCards className="size-5" />}
            label="Total committed"
            value={formatCurrency(totals.spent)}
            detail={`${formatCurrency(totals.remaining)} remaining`}
            accentClassName="bg-blue-100 text-blue-700"
          />
          <SummaryCard
            icon={<CalendarDays className="size-5" />}
            label="Paid"
            value={formatCurrency(totals.paid)}
            detail={`${formatCurrency(totals.planned)} still planned`}
            accentClassName="bg-emerald-100 text-emerald-700"
          />
          <SummaryCard
            icon={<Hammer className="size-5" />}
            label="Line items"
            value={String(expenses.length)}
            detail={`${categoryTotals.length} active categories`}
            accentClassName="bg-violet-100 text-violet-700"
          />
          <Card className={budgetTone.card}>
            <CardHeader className="pb-3">
              <CardDescription className={budgetTone.detail}>
                Budget used
              </CardDescription>
              <CardTitle className={`text-2xl ${budgetTone.text}`}>
                {Math.round(totals.progress)}%
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Progress value={totals.progress} className={budgetTone.progress} />
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-6 lg:grid-cols-[420px_1fr]">
          <Card className="border-white/80 bg-white/90 shadow-lg shadow-slate-200/70">
            <CardHeader>
              <CardTitle className="text-2xl font-bold">Add expense</CardTitle>
              <CardDescription>
                Save values in {projectCurrency}; EUR entries are converted to
                RON using your rate.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="grid gap-4" onSubmit={addExpense}>
                <div className="grid gap-2">
                  <Label htmlFor="amount">
                    Expense value ({projectCurrency})
                  </Label>
                  <Input
                    id="amount"
                    min="0"
                    required
                    step="0.01"
                    type="number"
                    placeholder="1200"
                    value={form.amount}
                    onChange={(event) =>
                      setForm({ ...form, amount: event.target.value })
                    }
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="category">Category</Label>
                  <select
                    id="category"
                    value={form.category}
                    onChange={(event) =>
                      setForm({ ...form, category: event.target.value })
                    }
                    className="h-9 rounded-lg border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="title">Expense name</Label>
                    <Input
                      id="title"
                      placeholder="Kitchen cabinets"
                      value={form.title}
                      onChange={(event) =>
                        setForm({ ...form, title: event.target.value })
                      }
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="date">Date</Label>
                    <Input
                      id="date"
                      required
                      type="date"
                      value={form.date}
                      onChange={(event) =>
                        setForm({ ...form, date: event.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="vendor">Vendor or contractor</Label>
                  <Input
                    id="vendor"
                    placeholder="Supplier name"
                    value={form.vendor}
                    onChange={(event) =>
                      setForm({ ...form, vendor: event.target.value })
                    }
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    placeholder="Invoice number, delivery date, or details"
                    value={form.notes}
                    onChange={(event) =>
                      setForm({ ...form, notes: event.target.value })
                    }
                  />
                </div>

                <Button type="submit" size="lg" className="w-full">
                  <Plus className="size-4" />
                  Add expense
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-6">
            <Card className="border-white/80 bg-white/90 shadow-lg shadow-slate-200/70">
              <CardHeader>
                <CardTitle className="text-2xl font-bold">
                  Colorful category split
                </CardTitle>
                <CardDescription>
                  A pie chart showing how Family Milos is spending the remodel
                  budget.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {categoryTotals.length > 0 ? (
                  <div className="grid gap-6 lg:grid-cols-[1fr_220px] lg:items-center">
                    <ChartContainer
                      config={chartConfig}
                      className="mx-auto h-80 w-full max-w-md"
                      initialDimension={{ width: 360, height: 320 }}
                    >
                      <PieChart>
                        <ChartTooltip
                          content={
                            <ChartTooltipContent
                              hideLabel
                              nameKey="category"
                              formatter={(value, name) => (
                                <div className="flex min-w-32 items-center justify-between gap-4">
                                  <span className="text-muted-foreground">
                                    {name}
                                  </span>
                                  <span className="font-mono font-medium text-foreground">
                                    {formatCurrency(Number(value))}
                                  </span>
                                </div>
                              )}
                            />
                          }
                        />
                        <Pie
                          data={categoryTotals}
                          dataKey="total"
                          nameKey="category"
                          innerRadius={62}
                          outerRadius={110}
                          paddingAngle={2}
                        >
                          {categoryTotals.map((entry) => (
                            <Cell key={entry.category} fill={entry.fill} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ChartContainer>

                    <div className="grid gap-3">
                      {categoryTotals.map((item) => (
                        <div
                          key={item.category}
                          className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="size-3 rounded-full"
                              style={{ backgroundColor: item.fill }}
                            />
                            <span>{item.category}</span>
                          </div>
                          <span className="font-medium">
                            {formatCurrency(item.total)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Add an expense to see category totals.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card className="border-white/80 bg-white/90 shadow-lg shadow-slate-200/70">
              <CardHeader>
                <CardTitle className="text-2xl font-bold">
                  Family Milos expense list
                </CardTitle>
                <CardDescription>
                  Your entries are saved in this browser with local storage.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Expense</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedExpenses.map((expense) => (
                      <TableRow key={expense.id}>
                        <TableCell>
                          <div className="font-medium">{expense.title}</div>
                          <div className="text-xs text-muted-foreground">
                            {[expense.vendor, expense.notes]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </TableCell>
                        <TableCell>{expense.category}</TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={getStatusClassName(expense.status)}
                          >
                            {expense.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {new Date(expense.date).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(expense.amount)}
                        </TableCell>
                        <TableCell>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete ${expense.title}`}
                            onClick={() => removeExpense(expense.id)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {sortedExpenses.length === 0 ? (
                  <>
                    <Separator className="my-4" />
                    <p className="text-center text-sm text-muted-foreground">
                      No expenses yet. Add the first remodeling cost above.
                    </p>
                  </>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </section>
      </div>
    </main>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  detail,
  accentClassName,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  accentClassName: string;
}) {
  return (
    <Card className="border-white/80 bg-white/90 shadow-lg shadow-slate-200/60">
      <CardHeader className="pb-3">
        <div
          className={`mb-3 flex size-10 items-center justify-center rounded-xl ${accentClassName}`}
        >
          {icon}
        </div>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">{detail}</CardContent>
    </Card>
  );
}
