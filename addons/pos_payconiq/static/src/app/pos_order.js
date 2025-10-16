import { patch } from "@web/core/utils/patch";
import { PosOrder } from "@point_of_sale/app/models/pos_order";

const NOT_IN_PROGRESS_STATUS = new Set(["pending", "retry", "done", "reversed"]);

patch(PosOrder.prototype, {
    canSendPaymentline(paymentMethod) {
        const result = super.canSendPaymentline(...arguments);
        if (!result) {
            return result;
        }

        if (
            paymentMethod.payment_provider === "payconiq" &&
            paymentMethod.payconiq_usage === "sticker" &&
            this.payment_ids.length
        ) {
            const hasInProgressPayment = this.payment_ids.some(
                (p) =>
                    p.payment_method_id.id === paymentMethod.id &&
                    p.payment_status &&
                    !NOT_IN_PROGRESS_STATUS.has(p.payment_status)
            );

            if (hasInProgressPayment) {
                return false;
            }
        }

        return result;
    },
});
