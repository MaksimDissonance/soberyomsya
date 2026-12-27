import type { ActivityAvailability } from "./activities/availability";
import type {
  ActivityKind,
  Category,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  ThemeId,
  UserRole,
} from "./constants";

export interface PublicUser {
  id: string;
  displayName: string;
  avatarConfig: string | null;
  avatarImage: string | null;
}

export interface CurrentUser extends PublicUser {
  email: string;
  bio: string;
  role: UserRole;
}

export type ActivityEffectiveStatus = "upcoming" | "finished" | "cancelled";

export interface ActivityCardData {
  id: string;
  kind: ActivityKind;
  title: string;
  category: Category;
  startsAt: string;
  city: string;
  district: string;
  place: string;
  participantsCount: number;
  maxParticipants: number | null;
  minParticipants: number | null;
  availability: ActivityAvailability;
  organizer: PublicUser;
  participantsPreview: PublicUser[];
  status: ActivityEffectiveStatus;
  isOrganizer?: boolean;
  isParticipant?: boolean;
}

export interface OrganizerStats {
  verified: boolean;
  hostedCount: number;
  markedCount: number;
  attendedCount: number;
  /** Целая доля пришедших среди отмеченных, например 86; null — отметок ещё не было. */
  showRate: number | null;
}

export interface ActivityFilters {
  type: "all" | ActivityKind;
  category: Category | null;
  city: string | null;
  district: string | null;
  date: string | null;
  when: "today" | "weekend" | null;
}

export const EMPTY_ACTIVITY_FILTERS: ActivityFilters = {
  type: "all",
  category: null,
  city: null,
  district: null,
  date: null,
  when: null,
};

export interface ActivityParticipant extends PublicUser {
  isOrganizer: boolean;
  joinedAt: string;
  /** Заполняется только для организатора после начала встречи. */
  attended: boolean | null;
}

export interface ActivityDetails {
  id: string;
  kind: ActivityKind;
  title: string;
  description: string;
  category: Category;
  startsAt: string;
  city: string;
  place: string;
  sourceUrl: string | null;
  maxParticipants: number | null;
  minParticipants: number | null;
  district: string;
  organizer: PublicUser;
  organizerStats: OrganizerStats;
  availability: ActivityAvailability;
  cancelReason: string;
  status: ActivityEffectiveStatus;
  isCancelled: boolean;
  isFinished: boolean;
  isChatClosed: boolean;
  chatClosedAt: string | null;
  isHidden: boolean;
  organizerBanned: boolean;
  participantsCount: number;
  participants: ActivityParticipant[];
  viewer: {
    isParticipant: boolean;
    isOrganizer: boolean;
    canJoin: boolean;
    joinDisabledReason: string | null;
    canLeave: boolean;
    canCancel: boolean;
    canTransfer: boolean;
    canPost: boolean;
    canMarkAttendance: boolean;
    isBlockedByViewer: boolean;
    hasReported: boolean;
  };
}

export interface ChatMessageView {
  id: number;
  activityId: string;
  body: string;
  createdAt: string;
  timeLabel: string;
  author: PublicUser;
}

export type ChatReadOnlyReason = "cancelled" | "blocked" | "closed";

export interface ReportableUserProfile {
  id: string;
  displayName: string;
  bio: string;
  avatarConfig: string | null;
  avatarImage: string | null;
  createdAt: string;
  bannedAt: string | null;
  role: UserRole;
  organizerStats: OrganizerStats;
  activities: ActivityCardData[];
  viewer: {
    isSelf: boolean;
    isAdmin: boolean;
    hasBlocked: boolean;
    hasReported: boolean;
  };
}

export interface BlockedUserItem extends PublicUser {
  blockedAt: string;
}

export interface AdminReportItem {
  id: string;
  targetType: ReportTargetType;
  reason: ReportReason;
  comment: string;
  status: ReportStatus;
  createdAt: string;
  reporter: {
    id: string;
    displayName: string;
    email: string;
  };
  target:
    | {
        type: "activity";
        id: string;
        kind: ActivityKind;
        title: string;
        status: "active" | "cancelled";
        startsAt: string;
        hiddenAt: string | null;
        organizerId: string;
        organizerName: string;
        organizerBannedAt: string | null;
      }
    | {
        type: "user";
        id: string;
        displayName: string;
        email: string;
        bannedAt: string | null;
      };
}

export interface AdminUserItem {
  id: string;
  email: string;
  displayName: string;
  avatarConfig: string | null;
  avatarImage: string | null;
  role: UserRole;
  bannedAt: string | null;
  verifiedOrganizerAt: string | null;
  createdAt: string;
  activitiesCount: number;
  reportsAgainstCount: number;
}

export interface NotificationView {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  createdAt: string;
  timeLabel: string;
  readAt: string | null;
}

export interface AdminActivityItem {
  id: string;
  kind: ActivityKind;
  title: string;
  category: Category;
  startsAt: string;
  city: string;
  place: string;
  status: "active" | "cancelled";
  hiddenAt: string | null;
  chatClosedAt: string | null;
  createdAt: string;
  organizer: {
    id: string;
    displayName: string;
    email: string;
    bannedAt: string | null;
  };
  participantsCount: number;
  messagesCount: number;
  lastMessageAt: string | null;
}

export interface AuditLogItem {
  id: number;
  actorId: string | null;
  actorName: string;
  actorEmail: string;
  action: string;
  actionLabel: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface AdminDashboardStats {
  usersCount: number;
  newUsers7d: number;
  upcomingActivities: number;
  hiddenActivities: number;
  openReports: number;
  totalMessages: number;
  closedChats: number;
  closedReports: number;
}

export interface CatalogResult {
  activities: ActivityCardData[];
  cities: string[];
  districts: string[];
  totalUpcoming: number;
  featured: ActivityCardData | null;
}

export interface MyActivitiesResult {
  upcoming: ActivityCardData[];
  archive: ActivityCardData[];
}

export type { ThemeId };
