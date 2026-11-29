// Mirrors backend/app/schemas.py (source of truth). OWNER: F1. Keep in sync when schemas change (see contracts/schemas.json).
export type Clearance = "Internal" | "Confidential";
export type Visibility = Clearance;
export type DecisionStatus = "Draft" | "Approved" | "Revised" | "Reversed";
export type ItemStatus = "Open" | "Closed";
export type ImpactKind = "root" | "direct" | "indirect";
export type ActionStatus = "Pending" | "Acknowledged" | "InProgress" | "Completed" | "Blocked" | "Withdrawn" | "ReviewRequired";
export type NotificationKind = "action" | "correction";
export type DecisionType = "Budget revision" | "Reschedule" | "Cancel" | "Suspend" | "Scope change" | "Reverse" | "Other";

export interface Employee { employee_id: string; team: string; role: string; manager_id: string | null; clearance: Clearance }
export interface Issue { severity: "blocking" | "warning"; code: string; message: string; ref: string | null }
export interface Decision { decision_id: string; timestamp: string; program_id: string; root_work_id: string; decider_id: string; decision_type: DecisionType; status: DecisionStatus; visibility: Visibility; reverses_id: string | null; decision_text: string; processed: boolean }
export interface DecisionSummary { decision_id: string; timestamp: string; program_id: string; decision_type: string; status: DecisionStatus; visibility: Visibility; root_work_id: string; decider_id: string; reverses_id: string | null; processed: boolean; text: string }
export interface ItemRef { work_id: string; deliverable: string; program_id: string; due_date: string }
export interface ImpactItem { work_id: string; depth: number; kind: ImpactKind; via_work_id: string | null; path: string[]; owner_id: string; work_status: ItemStatus; notify_owner: boolean; reason: string }
export interface ExcludedItem { work_id: string; reason: string }
export interface NotificationContent { redacted: boolean; your_items?: ItemRef[]; decision_type?: string | null; decision_text?: string | null; decider_id?: string | null; safe_context?: string | null; message?: string }
export interface Notification { notification_id: string; decision_id: string; recipient_id: string; kind: NotificationKind; work_ids: string[]; status: ActionStatus; supersedes_id: string | null; content: NotificationContent; history?: string[]; created_at?: string; updated_at?: string; viewed_at?: string | null; viewed_by?: string | null }
export interface ReviewItem { review_id: string; decision_id: string; reason: string; state: "Open" | "Resolved" }
export interface DecisionDetail { decision: Decision; impact: ImpactItem[]; excluded: ExcludedItem[]; recipients: string[]; notifications: Notification[]; reverses: string | null; reversed_by: string | null; review_items: ReviewItem[]; note: string | null; audit_events?: AuditEvent[] }
export interface Interpretation { decision_type: DecisionType; program_id: string | null; root_work_id: string | null; deliverable: string | null; reverses_id: string | null; instruction: string | null; visibility: Visibility | null; missing: string[]; confidence: number; source?: "structured" | "template" | "llm" }
export interface InterpretRequest { text: string; visibility?: Visibility | null }
export interface InterpretResult { status: "ok" | "needs_clarification"; interpretation: Interpretation; questions: string[] }
export interface CreateDecisionRequest { text: string; visibility?: Visibility; program_id?: string | null; root_work_id?: string | null; decision_type?: DecisionType | null; reverses_id?: string | null }
export interface TransitionRequest { to: "Acknowledged" | "InProgress" | "Completed" | "Blocked"; note?: string | null }
export interface AuditEvent { seq?: number; ts?: string; decision_id: string | null; event: string; actor: string | null; detail: Record<string, unknown> }
export interface DashboardCounts { decisions_total?: number; decisions_by_status: Record<string, number>; actions_by_status: Record<string, number>; review_open: number; redacted_notifications?: number; drafts_held: number }
export interface SetScore { precision: number; recall: number; f1: number }
export interface BenchmarkResult { split: "dev" | "holdout" | "all"; decisions: number; affected_work: SetScore; recipients: SetScore; redaction_correct: number; action_status_correct: number; failures: string[] }
export interface ErrorResponse { error: { code: string; message: string; details: Record<string, unknown> } }
export interface GraphNode { work_id: string; deliverable: string | null; owner_id: string | null; team: string | null; status: ItemStatus; due_date: string | null; visibility: Visibility; restricted: boolean }
export interface GraphEdge { source: string; target: string }   // source = prerequisite, target = dependent; impact flows source -> target
export interface ProgramGraph { program_id: string; nodes: GraphNode[]; edges: GraphEdge[] }
export interface ProgramInfo { program_id: string; work_items?: number }
export interface OrgSummary { employees: number; work_items: number; dependencies: number; decisions: number; teams: string[]; programs: ProgramInfo[] }
export interface ExplainResponse { text: string; source?: "llm" | "template"; decision_id?: string; affected_items_count?: number; recipients_count?: number; reasons?: string[] }
export interface ResolveRequest { action: "withdraw" | "compensated"; note?: string | null }
export interface ReplayRequest { split?: "dev" | "holdout" | "all" }
export interface LoginRequest { identifier: string; password: string; remember?: boolean }
export interface LoginResponse { token: string; user: Employee; expires_in: number }
