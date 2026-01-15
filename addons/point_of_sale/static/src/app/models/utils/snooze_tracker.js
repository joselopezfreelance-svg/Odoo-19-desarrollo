const { DateTime } = luxon;
import { reactive } from "@odoo/owl";

const REFRESH_DELAY = 1000;

export class SnoozedProductTracker {
    constructor(snoozes) {
        this.state = reactive({ snoozedProductIds: new Set() });
        if (snoozes) {
            this.setSnoozes(snoozes);
        }
    }

    setSnoozes(snoozes) {
        this.snoozes = snoozes || [].filter(Boolean);
        this.refresh();
    }

    refresh() {
        if (this.updateTimeout) {
            clearTimeout(this.updateTimeout);
            this.updateTimeout = null;
        }
        const now = DateTime.now();
        const activeSnoozes = this.snoozes.filter(
            ({ start_time, end_time }) => start_time <= now && (!end_time || end_time >= now)
        );
        const snoozedProductIds = new Set();
        activeSnoozes.forEach((snooze) => {
            snoozedProductIds.add(snooze.raw.product_template_id);
        });
        this.state.snoozedProductIds = snoozedProductIds;

        // Schedule next refresh at earliest relevant boundary:
        // - earliest end among active snoozes
        // - earliest start among future snoozes (so they can become active)
        const candidateTimes = [];
        const nowMs = now.toMillis();
        for (const s of activeSnoozes) {
            if (s.end_time) {
                candidateTimes.push(s.end_time.toMillis());
            }
        }
        for (const s of this.snoozes) {
            const startMs = s.start_time.toMillis();
            if (startMs > nowMs) {
                candidateTimes.push(startMs);
            }
        }

        if (!candidateTimes.length) {
            return;
        }

        const nextBoundary = Math.min(...candidateTimes);
        const delay = Math.max(0, nextBoundary - nowMs);
        this.updateTimeout = setTimeout(() => this.refresh(), delay + REFRESH_DELAY);
    }

    isProductSnoozed(product) {
        return this.state.snoozedProductIds.has(product.id); // ensure reactivity is triggered when snoozedProductIds is updated
    }
}
