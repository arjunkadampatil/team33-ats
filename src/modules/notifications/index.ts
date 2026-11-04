export interface Delivery {
  id: string;
  recipient: string;
  template: string;
  data: Record<string, unknown>;
  created_at: string;
}

export interface SendNotificationInput {
  to: string;
  template: string;
  data?: Record<string, unknown>;
}

// Notifications module exposes only this public interface.
// Notifications depends on neither candidates nor scheduling.
export async function sendNotification(_input: SendNotificationInput): Promise<Delivery | null> {
  return null;
}
