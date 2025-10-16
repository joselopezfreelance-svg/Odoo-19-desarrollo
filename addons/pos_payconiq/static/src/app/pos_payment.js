import { patch } from "@web/core/utils/patch";
import { PosPayment } from "@point_of_sale/app/models/pos_payment";

patch(PosPayment.prototype, {
    handlePaymentResponse(isPaymentSuccessful) {
        if (!this.isPayconiq) {
            return super.handlePaymentResponse(...arguments);
        }

        if (!isPaymentSuccessful) {
            this.setPaymentStatus("retry");
        }
        return false;
    },

    get isPayconiq() {
        return this.payment_provider === "payconiq";
    },
});
