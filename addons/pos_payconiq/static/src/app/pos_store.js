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

    predicateGetPaymentToForceCancel(payment) {
        return (
            super.predicateGetPaymentToForceCancel(...arguments) ||
            (payment.payment_provider === "payconiq" && payment.payment_status === "waiting")
        );
    },

    async handlePayconiqNotification({ payment_id, payconiq_status }) {
        const paymentLine = this.models["pos.payment"].get(payment_id);
        if (!paymentLine) {
            return;
        }
        // refresh payment line to get the latest data
        await this.data.read("pos.payment", [paymentLine.id]);

        const order = paymentLine.pos_order_id;
        const currentOrder = this.getOrder();
        const isCurrentOrder = order === currentOrder;
        const isCurrentPaymentLine =
            isCurrentOrder && paymentLine.uuid === this.qrCode?.paymentline.uuid;

        // --- SUCCEEDED ---
        if (payconiq_status === "SUCCEEDED") {
            paymentLine.updateCustomerDisplayQrCode(null);

            // Other order selected
            if (!isCurrentOrder) {
                const message = order.toBeValidate()
                    ? `The order ${order.floatingOrderName} has been fully paid.\nYou just need to validate it.`
                    : `The order ${order.floatingOrderName} has been partially paid.`;
                this.notification.add(message, { type: "success" });
                return;
            }

            // Other payment line selected
            if (!isCurrentPaymentLine) {
                this.notification.add(_t("Payment received"), { type: "success" });
                await this.autoValidateOrder({ order });
                return;
            }

            // Current payment line
            this.closeQrCode();
            await this.autoValidateOrder({ order });
            return;
        }

        // --- FAILED ---
        else if (
            ["AUTHORIZATION_FAILED", "FAILED", "EXPIRED", "CANCELLED"].includes(payconiq_status)
        ) {
            paymentLine.updateCustomerDisplayQrCode(null);
            const message = this.getPayconiqErrorMessage(payconiq_status, order);
            this.notification.add(message, { type: "warning" });

            // Current payment line
            if (isCurrentPaymentLine) {
                this.closeQrCode();
            }

            return;
        }
    },

    getPayconiqErrorMessage(status, order) {
        const isCurrentOrder = order === this.getOrder();
        if (status === "EXPIRED") {
            return isCurrentOrder
                ? _t("Payment expired")
                : _t("A payment for order %s has expired.", order.floatingOrderName);
        }
        if (status === "CANCELLED") {
            return isCurrentOrder
                ? _t("Payment cancelled")
                : _t("A payment for order %s was cancelled.", order.floatingOrderName);
        }
        return isCurrentOrder
            ? _t("Payment failed")
            : _t("A payment for order %s has failed.", order.floatingOrderName);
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
