import { PaymentScreenPaymentLines } from "@point_of_sale/app/screens/payment_screen/payment_lines/payment_lines";
import { patch } from "@web/core/utils/patch";
import { useVivaApp } from "../../../hooks/use_viva_app";
import { _t } from "@web/core/l10n/translation";

patch(PaymentScreenPaymentLines.prototype, {
    setup() {
        super.setup();
        this.vivaApp = useVivaApp();
    },

    getPaymentActionState(line) {
        if (this.vivaApp.isIntegrated(line)) {
            return {
                id: "vivacom_continue_app",
                title: _t("Continue on Viva app"),
                actions: [
                    {
                        id: "vivacom_reset_integration",
                        icon: "fa fa-mobile ",
                        label: _t("Reset Integration"),
                        title: _t("Reset Integration"),
                        action: () => this.vivaApp.resetIntegration(line),
                        classes: "vivacom_reset_integration",
                        severity: "danger",
                    },
                ],
            };
        }

        return super.getPaymentActionState(...arguments);
    },
});
