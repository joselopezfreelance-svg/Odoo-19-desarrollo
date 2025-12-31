import { patch } from "@web/core/utils/patch";
import { _t } from "@web/core/l10n/translation";
import { PosStore } from "@point_of_sale/app/services/pos_store";

patch(PosStore.prototype, {
    async setup() {
        await super.setup(...arguments);
        this.handlePayconiqNotification = this.handlePayconiqNotification.bind(this);
        this.data.connectWebSocket(
            "PAYCONIQ_PAYMENTS_NOTIFICATION",
            this.handlePayconiqNotification
        );
    },

    async handlePayconiqNotification({ payment_id, payconiq_status }) {
        const paymentLine = this.models["pos.payment"].get(payment_id);
        if (!paymentLine) {
            return;
        }
        const order = paymentLine.pos_order_id;

        // refresh payment line to get the latest data
        await this.data.read("pos.payment", [paymentLine.id]);

        if (order !== this.getOrder()) {
            if (payconiq_status === "SUCCEEDED") {
                const orderName =
                    order.floating_order_name || order.tracking_number || order.pos_reference;
                const message = order.toBeValidate()
                    ? `The order ${orderName} has been fully paid.\nYou just need to validate it.`
                    : `The order ${orderName} has been partially paid.`;
                this.notification.add(message, { type: "success" });
            }
            return;
        }

        const closeQrCode = () => {
            this.closeQrCode();
            paymentLine.updateCustomerDisplayQrCode(null);
        };

        if (payconiq_status === "SUCCEEDED") {
            closeQrCode();
            await this.autoValidateOrder({ order });
        } else if (
            ["AUTHORIZATION_FAILED", "FAILED", "EXPIRED", "CANCELLED"].includes(payconiq_status)
        ) {
            const message = this.getPayconiqErrorMessage(payconiq_status);
            this.notification.add(message, { type: "warning" });
            closeQrCode();
        }
    },

    getPayconiqErrorMessage(status) {
        if (status === "EXPIRED") {
            return _t("Payment expired");
        }
        if (status === "CANCELLED") {
            return _t("Payment cancelled");
        }
        return _t("Payment failed");
    },

    canSendPaymentRequest({ paymentMethod, paymentline }) {
        paymentMethod = paymentMethod || paymentline.payment_method_id;
        if (
            paymentMethod.payment_provider === "payconiq" &&
            paymentMethod.payconiq_usage === "display"
        ) {
            return { status: true, message: "" };
        }
        return super.canSendPaymentRequest(...arguments);
    },
});
