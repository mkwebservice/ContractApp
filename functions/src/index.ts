import { onSchedule } from 'firebase-functions/v2/scheduler';
import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';

admin.initializeApp();
const db = getFirestore('contractflow');

interface StoredContract {
  name: string;
  provider?: string;
  endDate?: string | null;
  autoRenew?: boolean;
  renewalPeriodMonths?: number;
  noticePeriodValue?: number;
  noticePeriodUnit?: 'days' | 'weeks' | 'months';
  status?: string;
}

function subtractNotice(endDate: Date, value: number, unit: 'days' | 'weeks' | 'months'): Date {
  const safeVal = Math.max(0, value || 0);
  if (unit === 'months') {
    return new Date(endDate.getFullYear(), endDate.getMonth() - safeVal, endDate.getDate());
  }
  const days = unit === 'weeks' ? safeVal * 7 : safeVal;
  return new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() - days);
}

/**
 * Runs every morning at 08:00 Europe/Berlin and sends FCM Web Push notifications
 * to users whose contracts match one of their configured reminderDays (e.g., 30, 14, 7 days left).
 */
export const checkCancellationDeadlines = onSchedule(
  {
    schedule: '0 8 * * *',
    timeZone: 'Europe/Berlin',
    region: 'europe-west3',
  },
  async () => {
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    const usersSnap = await db.collection('users').listDocuments();

    for (const userDoc of usersSnap) {
      const settingsSnap = await userDoc.collection('profile').doc('settings').get();
      if (!settingsSnap.exists) continue;

      const settings = settingsSnap.data() as {
        pushEnabled?: boolean;
        fcmTokens?: string[];
        reminderDays?: number[];
        language?: 'en' | 'de';
      };

      if (!settings.pushEnabled || !settings.fcmTokens?.length) continue;
      const reminderDays = settings.reminderDays ?? [30, 14, 7];
      const lang = settings.language ?? 'en';

      const contractsSnap = await userDoc.collection('contracts').get();

      for (const cDoc of contractsSnap.docs) {
        const contract = cDoc.data() as StoredContract;
        if (!contract.endDate || contract.status === 'cancelled' || contract.status === 'paused') {
          continue;
        }

        const parts = contract.endDate.split('-').map(Number);
        if (parts.length !== 3) continue;
        let effectiveEnd = new Date(parts[0], parts[1] - 1, parts[2]);
        let deadline = subtractNotice(
          effectiveEnd,
          contract.noticePeriodValue ?? 1,
          contract.noticePeriodUnit ?? 'months'
        );

        if (contract.autoRenew && (contract.renewalPeriodMonths ?? 0) > 0) {
          let guard = 0;
          while (deadline < todayStart && guard < 120) {
            effectiveEnd = new Date(
              effectiveEnd.getFullYear(),
              effectiveEnd.getMonth() + (contract.renewalPeriodMonths ?? 12),
              effectiveEnd.getDate()
            );
            deadline = subtractNotice(
              effectiveEnd,
              contract.noticePeriodValue ?? 1,
              contract.noticePeriodUnit ?? 'months'
            );
            guard++;
          }
        }

        const daysRemaining = Math.round(
          (deadline.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)
        );

        if (reminderDays.includes(daysRemaining)) {
          const title =
            lang === 'de'
              ? `Kündigungsfrist in ${daysRemaining} Tagen`
              : `Cancellation deadline in ${daysRemaining} days`;
          const body =
            lang === 'de'
              ? `${contract.name} (${contract.provider || ''}) muss bis zum ${deadline.toLocaleDateString('de-DE')} gekündigt werden.`
              : `${contract.name} (${contract.provider || ''}) must be cancelled by ${deadline.toLocaleDateString('en-GB')}.`;

          await admin.messaging().sendEachForMulticast({
            tokens: settings.fcmTokens,
            notification: { title, body },
          });
        }
      }
    }
  }
);
