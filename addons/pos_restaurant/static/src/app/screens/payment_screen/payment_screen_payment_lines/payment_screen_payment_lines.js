import { patch } from "@web/core/utils/patch";
import { PaymentScreenPaymentLines } from "@point_of_sale/app/screens/payment_screen/payment_lines/payment_lines";
import { _t } from "@web/core/l10n/translation";

patch(PaymentScreenPaymentLines.prototype, {
    async sendPaymentAdjust(line) {
        const prevAmount = line.get_amount();
        const amountDiff =
            line.pos_order_id.get_total_with_tax() - line.pos_order_id.get_total_paid();
        const newAmount = prevAmount + amountDiff;

        line.set_amount(newAmount);
        line.set_payment_status("waiting");

        const isAdjustSuccessful =
            await line.payment_method_id.payment_interface?.send_payment_adjust(line.uuid);
        if (!isAdjustSuccessful) {
            line.set_amount(prevAmount);
        }

        line.set_payment_status("done");
    },

    getPaymentActionState(line) {
        const state = super.getPaymentActionState(line);

        // Replace "reverse" action button by "adjust_amount"
        if (
            state.id === "done" &&
            line.canBeAdjusted() &&
            line.pos_order_id.amountPaid < line.pos_order_id.priceIncl
        ) {
            state.actions = state.actions.filter((action) => action.id !== "done_reverse");
            state.actions.push({
                id: "done_adjust_amount",
                label: _t("Adjust Amount"),
                title: _t("Adjust Amount"),
                action: () => this.props.sendPaymentAdjust(line),
                classes: "send_adjust_amount",
                severity: "warning",
            });
        }

        return state;
    },
});
