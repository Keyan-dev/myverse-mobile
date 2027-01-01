export interface FinanceMonthSummary {
  periodStart: string;
  periodEnd: string;
  currency: string;
  totalIncomeMinor: string;
  totalExpenseMinor: string;
  totalDebtPaymentsMinor: string;
  netCashFlowMinor: string;
  totalOutstandingDebtMinor: string;
  activeDebtCount: number;
  transactionCount: number;
}

export interface CategoryBreakdownItem {
  categoryId: string | null;
  categoryName: string;
  totalMinor: string;
  formattedTotal: string;
  count: number;
}

export interface TransactionItem {
  id: string;
  type: 'INCOME' | 'EXPENSE' | 'DEBT_PAYMENT' | 'TRANSFER';
  amountMinor: string;
  formattedAmount: string;
  currency: string;
  note: string | null;
  categoryId: string | null;
  categoryName?: string | null;
  accountId: string | null;
  occurredAt: string;
  localDate?: string;
}

export interface DailyFinanceSummary {
  date: string;
  currency: string;
  totalIncomeMinor: string;
  totalExpenseMinor: string;
  formattedTotalExpense: string;
  expenseCount: number;
  expenses: TransactionItem[];
  breakdown: CategoryBreakdownItem[];
}

export interface DebtItem {
  id: string;
  title: string;
  lender: string | null;
  principalMinor: string;
  remainingMinor: string;
  formattedRemaining: string;
  currency: string;
  status: 'ACTIVE' | 'PAID';
  dueDate: string | null;
  note: string | null;
}

export interface RecurringRuleItem {
  id: string;
  title: string;
  type: 'INCOME' | 'EXPENSE' | 'DEBT_PAYMENT' | 'TRANSFER';
  amountMinor: string;
  formattedAmount: string;
  cadence: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  nextDueDate: string;
  active: boolean;
}

export interface CategoryItem {
  id: string;
  name: string;
  kind: 'INCOME' | 'EXPENSE';
}

export interface ActivityLogItem {
  id: string;
  source: 'MANUAL' | 'AI_AGENT' | 'MCP' | 'SYSTEM';
  entityType: string;
  entityId: string;
  action: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  revertedAt: string | null;
  createdAt: string;
}

export interface PendingActionItem {
  id: string;
  source: 'AI_AGENT' | 'MCP' | 'SYSTEM' | 'MANUAL';
  toolName: string;
  summary: string;
  payload: Record<string, unknown>;
  status: 'PENDING' | 'EXECUTED' | 'CANCELLED' | 'EXPIRED';
  expiresAt: string;
  createdAt: string;
}

export interface DashboardResponse {
  generatedAt: string;
  currency: string;
  todayExpenseMinor: string;
  todayExpenseFormatted: string;
  todayJournalEntryCount: number;
  todaySummaryGenerated: boolean;
  finance: FinanceMonthSummary;
  openTaskCount: number;
  upcomingReminderCount: number;
  upcomingRenewalCount: number;
  pendingActionCount: number;
  recentActivity: ActivityLogItem[];
}

export interface TaskItem {
  id: string;
  title: string;
  notes: string | null;
  status: 'OPEN' | 'DONE';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  dueAt: string | null;
  completedAt: string | null;
}

export interface ReminderItem {
  id: string;
  title: string;
  cadence: 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  dueAt: string;
  status: 'ACTIVE' | 'COMPLETED';
  linkedEntityType: string | null;
  linkedEntityId: string | null;
}

export interface UpcomingItem {
  sourceType: 'TASK' | 'REMINDER';
  id: string;
  title: string;
  dueAt: string;
  overdue: boolean;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH';
  cadence?: 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
}

export interface DocumentItem {
  id: string;
  title: string;
  category: string;
  tags: string[];
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  status: 'PENDING' | 'ACTIVE';
  createdAt: string;
}

export interface AssetItem {
  id: string;
  name: string;
  category: string;
  purchaseDate: string | null;
  purchaseCostMinor: string | null;
  currency: string;
  identifier: string | null;
  metadata?: Record<string, unknown> | null;
  totalMaintenanceMinor?: string;
  formattedTotalMaintenance?: string;
}

export interface MaintenanceLogItem {
  id: string;
  assetId: string;
  title: string;
  servicedAt: string;
  costMinor: string | null;
  formattedCost: string | null;
  notes: string | null;
}

export interface InsurancePolicyItem {
  id: string;
  title: string;
  policyType?: string;
  insurer: string | null;
  policyNumber: string | null;
  coverageMinor: string | null;
  premiumMinor: string | null;
  currency?: string;
  renewalDate: string;
  assetId: string | null;
  overdue?: boolean;
}

export interface JournalEntryItem {
  id: string;
  entryType: 'EVENT' | 'NOTE' | 'REFLECTION' | 'MILESTONE';
  title: string | null;
  content: string;
  mood: string | null;
  tags: string[];
  occurredAt: string;
}

export interface DailySummaryItem {
  id: string;
  date: string;
  narrative: string;
  highlights: string[];
  statsSnapshot: Record<string, unknown>;
  modelUsed?: string | null;
  isEdited?: boolean;
  updatedAt: string;
}

export interface DayJournalView {
  date: string;
  entries: JournalEntryItem[];
  finance: DailyFinanceSummary | null;
  completedTasks: TaskItem[];
  remindersDue: ReminderItem[];
  summary: DailySummaryItem | null;
  statsSnapshot: {
    date: string;
    currency?: string;
    totalExpenseMinor?: string;
    totalIncomeMinor?: string;
    expenseCount?: number;
    completedTaskCount?: number;
    dueReminderCount?: number;
    journalEntryCount?: number;
  };
}

export interface ApiTokenItem {
  id: string;
  name: string;
  scopes: string[];
  expiresAt: string | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface SessionItem {
  id: string;
  deviceLabel: string | null;
  expiresAt: string;
  revokedAt: string | null;
  lastUsedAt: string;
  createdAt: string;
}
