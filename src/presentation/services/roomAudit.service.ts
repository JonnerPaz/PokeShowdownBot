import { logWarn } from "../../features/common/logger.js";

import { SlidingWindowStore } from "./slidingWindowStore.js";

export type RoomAuditEventType =
  "room_create_burst" | "room_abandon" | "ticket_storm" | "rate_limit_hit" | "admin_force_close";

export type RoomAuditSeverity = "info" | "warn";

export interface RoomAuditEvent {
  id: number;
  type: RoomAuditEventType;
  severity: RoomAuditSeverity;
  actorKey: string;
  username?: string | undefined;
  roomCode?: string | undefined;
  detail: string;
  createdAt: string;
}

const MAX_AUDIT_EVENTS = 200;
const BURST_WINDOW_MS = 2 * 60_000;
const ROOM_CREATE_BURST_THRESHOLD = 5;
const TICKET_STORM_WINDOW_MS = 60_000;
const TICKET_STORM_THRESHOLD = 10;

export class RoomAuditService {
  private events: RoomAuditEvent[] = [];
  private nextId = 1;
  // Bounded sliding-window stores prevent unbounded RAM growth across unique Telegram IDs.
  private readonly roomCreateHits = new SlidingWindowStore<number>({
    windowMs: BURST_WINDOW_MS,
  });
  private readonly ticketHits = new SlidingWindowStore<number>({
    windowMs: TICKET_STORM_WINDOW_MS,
  });

  public recordRoomCreate(telegramId: number, username: string, roomCode: string): void {
    const count = this.roomCreateHits.record(telegramId);

    if (count >= ROOM_CREATE_BURST_THRESHOLD) {
      this.push({
        type: "room_create_burst",
        severity: "warn",
        actorKey: `tg:${telegramId}`,
        username,
        roomCode,
        detail: `${count} rooms created within 2m`,
      });
    }
  }

  public recordRoomAbandon(
    telegramId: number,
    username: string,
    roomCode: string,
    reason: string,
  ): void {
    this.push({
      type: "room_abandon",
      severity: "info",
      actorKey: `tg:${telegramId}`,
      username,
      roomCode,
      detail: `Match abandoned (${reason})`,
    });
  }

  public recordTicketRequest(telegramId: number, roomCode: string): void {
    const count = this.ticketHits.record(telegramId);

    if (count >= TICKET_STORM_THRESHOLD) {
      this.push({
        type: "ticket_storm",
        severity: "warn",
        actorKey: `tg:${telegramId}`,
        roomCode,
        detail: `${count} SSE tickets requested within 1m`,
      });
    }
  }

  public recordRateLimitHit(actorKey: string, path: string): void {
    this.push({
      type: "rate_limit_hit",
      severity: "warn",
      actorKey,
      detail: `Rate limit exceeded on ${path}`,
    });
  }

  public recordAdminForceClose(adminId: number, adminUsername: string, roomCode: string): void {
    this.push({
      type: "admin_force_close",
      severity: "info",
      actorKey: `tg:${adminId}`,
      username: adminUsername,
      roomCode,
      detail: "Room force-closed by administrator",
    });
  }

  public getRecentEvents(limit: number = 50): RoomAuditEvent[] {
    const bounded = Math.max(1, Math.min(MAX_AUDIT_EVENTS, limit));
    return this.events.slice(-bounded).reverse();
  }

  public getSummary(): { totalEvents: number; warnEventsLastHour: number } {
    const cutoff = Date.now() - 60 * 60_000;
    const warnEventsLastHour = this.events.filter(
      (e) => e.severity === "warn" && new Date(e.createdAt).getTime() >= cutoff,
    ).length;
    return {
      totalEvents: this.events.length,
      warnEventsLastHour,
    };
  }

  private push(input: Omit<RoomAuditEvent, "id" | "createdAt">): void {
    const event: RoomAuditEvent = {
      id: this.nextId++,
      ...input,
      createdAt: new Date().toISOString(),
    };
    this.events.push(event);
    if (this.events.length > MAX_AUDIT_EVENTS) {
      this.events = this.events.slice(-MAX_AUDIT_EVENTS);
    }
    if (event.severity === "warn") {
      logWarn("room.audit.alert", { ...event });
    }
  }
}
