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
  place: string;
  participantsCount: number;
  maxParticipants: number | null;
  organizer: PublicUser;
  participantsPreview: PublicUser[];
  status: ActivityEffectiveStatus;
  isOrganizer?: boolean;
  isParticipant?: boolean;
}

export interface ActivityFilters {
  type: "all" | ActivityKind;
  category: Category | null;
  city: string | null;
  date: string | null;
}

export const EMPTY_ACTIVITY_FILTERS: ActivityFilters = {
  type: "all",
  category: null,
  city: null,
  date: null,
};

export interface ActivityParticipant extends PublicUser {
  isOrganizer: boolean;
  joinedAt: string;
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
  organizer: PublicUser;
  status: ActivityEffectiveStatus;
  isCancelled: boolean;
  isFinished: boolean;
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

export interface ReportableUserProfile {
  id: string;
  displayName: string;
  bio: string;
  avatarConfig: string | null;
  createdAt: string;
  bannedAt: string | null;
  role: UserRole;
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
  role: UserRole;
  bannedAt: string | null;
  createdAt: string;
  activitiesCount: number;
  reportsAgainstCount: number;
}

export interface CatalogResult {
  activities: ActivityCardData[];
  cities: string[];
  totalUpcoming: number;
  featured: ActivityCardData | null;
}

export interface MyActivitiesResult {
  upcoming: ActivityCardData[];
  archive: ActivityCardData[];
}

export type { ThemeId };
