import { patch } from "@web/core/utils/patch";
import { _t } from "@web/core/l10n/translation";
import { PosStore } from "@point_of_sale/app/services/pos_store";
import { formatCurrency } from "@web/core/currency";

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

        // refresh payment line to get the latest data
        await this.data.read("pos.payment", [paymentLine.id]);

        if (paymentLine.pos_order_id !== this.getOrder()) {
            return;
        }

        const closeQrCode = () => {
            this.closeQrCode();
            paymentLine.closeQRCustomerDisplay();
        };

        if (payconiq_status === "SUCCEEDED") {
            const amount = formatCurrency(paymentLine.getAmount(), this.currency.id);
            this.notification.add(_t("Payment received: %s", amount), {
                type: "success",
            });
            closeQrCode();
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
});
