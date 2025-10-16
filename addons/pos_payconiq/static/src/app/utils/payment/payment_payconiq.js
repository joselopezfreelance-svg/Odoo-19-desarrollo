import { _t } from "@web/core/l10n/translation";
import { PaymentInterface } from "@point_of_sale/app/utils/payment/payment_interface";
import { registry } from "@web/core/registry";
import { AlertDialog, ConfirmationDialog } from "@web/core/confirmation_dialog/confirmation_dialog";

export class PaymentPayconiq extends PaymentInterface {
    setup() {
        super.setup(...arguments);
        this.supports_refunds = false;
    }

    async sendPaymentRequest(uuid) {
        const order = this.pos.getOrder();
        const line = order.getPaymentlineByUuid(uuid);

        if (!this.pos.canSendPaymentline(line.payment_method_id)) {
            this.dialog.add(AlertDialog, {
                title: _t("Oh snap !"),
                body: _t("This sticker is already in use for another payment."),
            });
            return false;
        }

        line.setPaymentStatus("waiting");
        await this.pos.syncAllOrders({ orders: [order] });
        const description = _t(
            "Payment at %s\nPOS %s",
            this.pos.company.name,
            this.pos.config.name
        );
        await this.pos.data.callRelated(
            "pos.payment.method",
            "create_payconiq_payment",
            [line.payment_method_id.id],
            {
                payment_id: line.id,
                amount: line.amount,
                currency: this.pos.currency.name,
                posId: this.pos.config.id,
                shopName: this.pos.config.name,
                paymentMethodId: line.payment_method_id.id,
                description: description,
                is_sticker: line.payment_method_id.payconiq_usage === "sticker",
            }
        );

        if (line.payment_method_id.payconiq_usage === "display") {
            line.sendQRToCustomerDisplay(line.payconiq_qr_code_url);
        }
        this.pos.displayQrCode({ qrCode: line.payconiq_qr_code_url, paymentLine: line });
        return true;
    }

    async sendPaymentCancel(order, uuid) {
        const line = order.getPaymentlineByUuid(uuid);

        const askForceCancel = async () =>
            new Promise((resolve) => {
                this.dialog.add(ConfirmationDialog, {
                    title: _t("Oh snap !"),
                    body: _t(
                        "The customer is currently completing the payment and it cannot be cancelled right now.\n" +
                            "If you need to cancel, please ask the customer to do so on their device."
                    ),
                    confirmLabel: _t("Ok"),
                    confirm: () => resolve(false),
                    cancelLabel: _t("Force Cancel"),
                    cancel: () => resolve(true),
                    dismiss: () => resolve(false),
                });
            });

        const onCancelFailed = (msg) => {
            this.dialog.add(AlertDialog, {
                title: _t("Failed to cancel payment."),
                body:
                    msg ||
                    _t("Something went wrong while cancelling the payment. Please try again."),
            });
        };

        // Payment already initiated
        if (line.payment_status === "identified") {
            return await askForceCancel();
        }

        // Payment not yet initiated
        try {
            await this.orm.call(
                "pos.payment.method",
                "cancel_payconiq_payment",
                [line.payment_method_id.id],
                { payment_id: line.id }
            );
        } catch (error) {
            const message = error.data?.message || "";
            // Asking if force cancel if PAYMENT_NOT_PENDING
            if (message.includes("PAYMENT_NOT_PENDING")) {
                return await askForceCancel();
            }
            onCancelFailed(message);
        }
        return true;
    }
}

registry.category("pos_payment_providers").add("payconiq", PaymentPayconiq);
