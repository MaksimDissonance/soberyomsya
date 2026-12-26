export type ActivityKind = "meetup" | "event";

export interface PublicUser {
  id: string;
  displayName: string;
  avatarConfig: string | null;
  avatarImage?: string | null;
}

export interface CurrentUser extends PublicUser {
  email: string;
  bio: string;
  role: "user" | "admin";
}

export interface ActivityCardData {
  id: string;
  kind: ActivityKind;
  title: string;
  category: string;
  startsAt: string;
  city: string;
  district: string;
  place: string;
  participantsCount: number;
  maxParticipants: number | null;
  minParticipants: number | null;
  availability: string;
  organizer: PublicUser;
  participantsPreview: PublicUser[];
  status: "upcoming" | "finished" | "cancelled";
  isOrganizer?: boolean;
  isParticipant?: boolean;
}

export interface OrganizerStats {
  verified: boolean;
  hostedCount: number;
  markedCount: number;
  attendedCount: number;
  showRate: number | null;
}

export interface ActivityParticipant extends PublicUser {
  isOrganizer: boolean;
  joinedAt: string;
  attended: boolean | null;
}

export interface ActivityDetails {
  id: string;
  kind: ActivityKind;
  title: string;
  description: string;
  category: string;
  startsAt: string;
  city: string;
  district: string;
  place: string;
  sourceUrl: string | null;
  maxParticipants: number | null;
  minParticipants: number | null;
  organizer: PublicUser;
  organizerStats: OrganizerStats;
  availability: string;
  cancelReason: string;
  status: "upcoming" | "finished" | "cancelled";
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
    canMarkAttendance: boolean;
    isBlockedByViewer: boolean;
    hasReported: boolean;
  };
}

export interface CatalogResponse {
  activities: ActivityCardData[];
  cities: string[];
  districts: string[];
  totalUpcoming: number;
  featured: ActivityCardData | null;
}

export interface MyActivitiesResponse {
  upcoming: ActivityCardData[];
  archive: ActivityCardData[];
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: CurrentUser;
}

export interface CatalogQuery {
  category?: string | null;
  city?: string | null;
  type?: "meetup" | "event" | "all";
  when?: "today" | "weekend" | null;
}
