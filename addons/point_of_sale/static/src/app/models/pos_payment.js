import { registry } from "@web/core/registry";
import { Base } from "./related_models";
import { formatCurrency } from "@point_of_sale/app/models/utils/currency";
const { DateTime } = luxon;

export class PosPayment extends Base {
    static pythonModel = "pos.payment";

    setup(vals) {
        super.setup(...arguments);
        this.payment_date = DateTime.now();
        this.amount = vals.amount || 0;
        this.ticket = vals.ticket || "";
        this.canBeReversed = false;
    }

    /**
     * Use camelCase naming for consistency with other models
     */
    get payment_interface() {
        return this.payment_method_id.payment_interface;
    }

    /**
     * Use camelCase naming for consistency with other models
     */
    get payment_provider() {
        return this.payment_method_id.payment_provider;
    }

    get useTerminal() {
        return this.payment_method_id.useTerminal;
    }

    get useQr() {
        return this.payment_method_id.useQr;
    }

    get useBankQrCode() {
        return this.payment_method_id.useBankQrCode;
    }

    isSelected() {
        return this.pos_order_id?.uiState?.selected_paymentline_uuid === this.uuid;
    }

    setAmount(value) {
        this.pos_order_id.assertEditable();
        this.amount = this.pos_order_id.currency.round(parseFloat(value) || 0);
    }

    getAmount() {
        return this.amount || 0;
    }

    getPaymentStatus() {
        return this.payment_status;
    }

    setPaymentStatus(value) {
        this.payment_status = value;

        // canBeReversed
        if (value === "done") {
            this.canBeReversed = this.payment_interface?.supports_reversals || false;
        } else if (value === "reversed") {
            this.canBeReversed = false;
        }
    }

    isDone() {
        const status = this.getPaymentStatus();
        return status ? status === "done" || status === "reversed" : true;
    }

    setCashierReceipt(value) {
        this.cashier_receipt = value;
    }

    setReceiptInfo(value) {
        this.ticket += value;
    }

    isElectronic() {
        return Boolean(this.getPaymentStatus());
    }

    // ----- Payment Request -----
    async pay() {
        if (this.useTerminal) {
            this.setPaymentStatus("waiting");
        }
        const success = await this.payment_interface.sendPaymentRequest(this.uuid);
        return this.handlePaymentResponse(success);
    }

    handlePaymentResponse(isPaymentSuccessful) {
        const status = isPaymentSuccessful ? "done" : "retry";
        this.setPaymentStatus(status);
        return isPaymentSuccessful;
    }

    // ----- Payment Cancel -----
    async cancelPayment(order) {
        if (this.useTerminal) {
            this.setPaymentStatus("waitingCancel");
        }
        const isCancelSuccessful = await this.payment_interface.sendPaymentCancel(order, this.uuid);
        return this.handlePaymentCancelResponse(isCancelSuccessful);
    }

    handlePaymentCancelResponse(isCancelSuccessful) {
        if (isCancelSuccessful) {
            this.setPaymentStatus("retry");
        } else if (this.useTerminal) {
            this.setPaymentStatus("waitingCustomerAction");
        }

        return isCancelSuccessful;
    }

    // ----- Payment Reversal -----
    async reversePayment() {
        this.setPaymentStatus("reversing");
        const isReversalSuccessful = await this.payment_interface.sendPaymentReversal(this.uuid);
        return this.handlePaymentReversalResponse(isReversalSuccessful);
    }

    handlePaymentReversalResponse(isReversalSuccessful) {
        if (isReversalSuccessful) {
            this.setAmount(0);
            this.setPaymentStatus("reversed");
        } else {
            this.setPaymentStatus("done");
            this.canBeReversed = false;
        }

        return isReversalSuccessful;
    }

    // ----- Customer Display QR Code -----
    sendQRToCustomerDisplay(qrCode) {
        if (qrCode) {
            this.qrPaymentData = {
                qrCode: qrCode,
                name: this.payment_method_id.name,
                amount: formatCurrency(this.getAmount(), this.pos_order_id.currency),
            };
        }
    }
    closeQRCustomerDisplay() {
        this.qrPaymentData = null;
    }

    /**
     * @param {object} - refundedPaymentLine
     * Override in dependent modules to update the refund payment line with the refunded payment line
     */
    updateRefundPaymentLine(refundedPaymentLine) {}

    canBeAdjusted() {
        if (this.payment_interface) {
            return this.payment_interface.canBeAdjusted(this.uuid);
        }
        return !this.payment_method_id.is_cash_count && !this.useBankQrCode;
    }

    async adjustAmount(amount) {
        if (this.payment_interface) {
            this.amount += amount;
            await this.payment_interface.sendPaymentAdjust(this.uuid);
        }
    }
}

registry.category("pos_available_models").add(PosPayment.pythonModel, PosPayment);
