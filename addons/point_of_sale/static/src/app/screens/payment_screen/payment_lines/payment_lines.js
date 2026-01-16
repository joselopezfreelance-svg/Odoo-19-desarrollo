import { _t } from "@web/core/l10n/translation";
import { NumberPopup } from "@point_of_sale/app/components/popups/number_popup/number_popup";
import { useService } from "@web/core/utils/hooks";
import { Component } from "@odoo/owl";
import { usePos } from "@point_of_sale/app/hooks/pos_hook";
import { parseFloat } from "@web/views/fields/parsers";
import { enhancedButtons } from "@point_of_sale/app/components/numpad/numpad";
import { PriceFormatter } from "@point_of_sale/app/components/price_formatter/price_formatter";

export class PaymentScreenPaymentLines extends Component {
    static template = "point_of_sale.PaymentScreenPaymentLines";
    static components = { PriceFormatter };
    static props = {
        paymentLines: { type: Array, optional: true },
        deleteLine: Function,
        selectLine: Function,
        sendForceDone: Function,
        sendForceCancel: Function,
        sendPaymentCancel: Function,
        sendPaymentRequest: Function,
        sendPaymentReverse: Function,
        updateSelectedPaymentline: Function,
        isRefundOrder: Boolean,
    };

    setup() {
        this.ui = useService("ui");
        this.pos = usePos();
        this.dialog = useService("dialog");

        this.forceCancelPayments();
    }

    forceCancelPayments() {
        for (const payment of this.props.paymentLines) {
            if (this.pos.paymentsToForceCancel.has(payment.id)) {
                this.props.sendForceCancel(payment);
                this.pos.paymentsToForceCancel.delete(payment.id);
            }
        }
    }

    async selectLine(paymentline) {
        this.props.selectLine(paymentline.uuid);
        if (this.ui.isSmall) {
            this.dialog.add(NumberPopup, {
                title: _t("New amount"),
                buttons: enhancedButtons(),
                startingValue: this.env.utils.formatCurrency(paymentline.getAmount(), false),
                getPayload: (num) => {
                    this.props.updateSelectedPaymentline(parseFloat(num));
                },
            });
        }
    }

    showQrCode(line) {
        this.pos.displayQrCode(line);
    }

    getPaymentActionState(line) {
        const status = line.payment_status;
        const isRefund = this.props.isRefundOrder;

        /**
         * Represents a payment status block containing a title and a list of actions.
         *
         * @typedef {Object} PaymentAction
         * @property {string} id                      - Unique identifier for the action.
         * @property {string} label                   - Text displayed on the action button.
         * @property {string} [title]                 - Title of the button. If not provided, `label` is used.
         * @property {Function} action                - Callback executed when the button is clicked.
         * @property {string} classes                 - Additional CSS classes to apply to the button.
         * @property {string} severity                - Bootstrap color variant (e.g., "danger", "warning", "success", "info", ...).
         * @property {boolean} [show]                 - Condition to determine if the action should be displayed (show by default).
         *
         * @typedef {Object} PaymentActionState
         * @property {string} id                      - Unique identifier for the payment state.
         * @property {string} title                   - Title of the payment status section.
         * @property {Array<PaymentAction>} actions   - Actions available for the current payment state.
         * @property {string} [icon]                  - Optional icon representing the payment state.
         *
         * @type {PaymentActionState}
         */
        const state = { title: "", actions: [] };

        // --- Pending
        if (status === "pending") {
            state.id = "pending";
            state.title = _t("Payment request pending");
            state.actions.push({
                id: "pending_send",
                label: _t("Send"),
                title: _t("Send Payment Request"),
                action: () => this.props.sendPaymentRequest(line),
                classes: "send_payment_request",
                severity: "primary",
            });
        }

        // --- Retry
        else if (status === "retry") {
            state.id = "retry";
            state.title = _t("Transaction cancelled");
            state.actions.push({
                id: "retry_send",
                label: _t("Retry"),
                title: _t("Send Payment Request"),
                action: () => this.props.sendPaymentRequest(line),
                classes: "send_payment_request",
                severity: "primary",
            });
        }

        // --- Force Done (connection error)
        else if (status === "force_done") {
            state.id = "force_done";
            state.title = _t("Connection error");
            state.actions.push({
                id: "force_done",
                label: _t("Force done"),
                title: _t("Force Done"),
                action: () => this.props.sendForceDone(line),
                classes: "send_force_done",
                severity: "warning",
            });
        }

        // --- Waiting
        else if (["waitingCustomerAction", "identified"].includes(status)) {
            state.id = "waiting_customer_action";
            state.icon = "fa fa-circle-o-notch fa-spin";
            if (line.useTerminal) {
                state.title = _t(isRefund ? "Refund in process" : "Waiting for card");
            } else if (line.useQr) {
                state.title =
                    status === "waitingCustomerAction"
                        ? _t("Waiting for the customer to scan the QR Code")
                        : _t("Waiting for the customer to complete the payment");
            }

            state.actions.push({
                id: "waiting_force_done",
                label: _t("Force done"),
                title: _t("Force Done"),
                action: () => this.props.sendForceDone(line),
                classes: "send_force_done",
                severity: "warning",
            });
            state.actions.push({
                id: "waiting_cancel",
                label: _t("Cancel"),
                title: _t("Cancel Payment Request"),
                action: () => this.props.sendPaymentCancel(line),
                classes: "send_payment_cancel",
                severity: "danger",
                show: !isRefund,
            });
        }

        // --- Request sent (waiting/waitingCancel/waitingCapture)
        else if (["waiting", "waitingCancel", "waitingCapture"].includes(status)) {
            state.id = "request_sent";
            state.icon = "fa fa-circle-o-notch fa-spin";
            state.title = _t("Request sent");
            state.actions.push({
                id: "request_force_done",
                label: _t("Force done"),
                title: _t("Force Done"),
                action: () => this.props.sendForceDone(line),
                classes: "send_force_done",
                severity: "warning",
                show: status === "waiting",
            });
            state.actions.push({
                id: "request_force_cancel",
                label: _t("Force Cancel"),
                title: _t("Force Cancel"),
                action: () => this.props.sendForceCancel(line),
                classes: "send_force_cancel",
                severity: "danger",
                show: status === "waitingCancel",
            });
        }

        // --- Reversing
        else if (status === "reversing") {
            state.id = "reversing";
            state.icon = "fa fa-circle-o-notch fa-spin";
            state.title = _t("Reversal request sent to terminal");
        }

        // --- Done (successful)
        else if (status === "done") {
            state.id = "done";
            state.title = isRefund ? _t("Refund Successful") : _t("Payment Successful");
            state.actions.push({
                id: "done_reverse",
                label: _t("Reverse"),
                title: _t("Reverse Payment"),
                action: () => this.props.sendPaymentReverse(line),
                classes: "send_payment_reversal",
                severity: "warning",
                show: line.canBeReversed,
            });
        }

        // --- Reversed
        else if (status === "reversed") {
            state.id = "reversed";
            state.title = _t("Payment reversed");
        }

        // --- Refund available (no status, refund order, and has payment interface)
        else if (!status && isRefund && line.payment_interface) {
            state.id = "refund_available";
            state.title = _t("Refund available");
            state.actions.push({
                id: "refund_send",
                label: _t("Refund"),
                title: _t("Send Refund Request"),
                action: () => this.props.sendPaymentRequest(line),
                classes: "send_refund_request",
                severity: "primary",
            });
        }

        return state;
    }
}
