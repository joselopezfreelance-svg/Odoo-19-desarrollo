import { patch } from "@web/core/utils/patch";
import { serializeDateTime } from "@web/core/l10n/dates";
import { PosStore } from "@point_of_sale/app/services/pos_store";

patch(PosStore.prototype, {
    async validateOrder({ order = this.getOrder(), isForceValidate = false } = {}) {
        // Order will be now synced on validate order if online payment is configured.
        const opts = this.getValidationOrderOptions({ order });
        if (
            !order.isSynced &&
            (opts.fastPaymentMethod?.is_online_payment ||
                order.payment_ids.find((p) => p.payment_method_id.is_online_payment))
        ) {
            order.date_order = serializeDateTime(luxon.DateTime.now());
            this.addPendingOrder([order.id]);
            await this.syncAllOrders();
        }
        return await super.validateOrder({ order, isForceValidate });
    },
});
